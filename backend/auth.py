"""Email/password sign-in for the theater API."""
import hashlib
import hmac
import json
import secrets
import sqlite3
import time
from contextlib import closing
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field, SecretStr

from database import get_connection
from Models.user import CreateUserProfile

router = APIRouter(prefix="/auth", tags=["Authentication"])
bearer = HTTPBearer(auto_error=False)
TTL = 86400


class Signup(CreateUserProfile):
    password: SecretStr


class Login(BaseModel):
    email: str = Field(max_length=320)
    password: SecretStr


class Session(BaseModel):
    user_id: int
    access_token: str
    token_type: str = "bearer"
    expires_in: int = TTL


def initialize_auth():
    with closing(get_connection()) as db, db:
        db.execute("BEGIN IMMEDIATE")
        columns = {row["name"] for row in db.execute("PRAGMA table_info(users)")}
        if "password_hash" not in columns:
            db.execute("ALTER TABLE users ADD COLUMN password_hash TEXT")
        db.execute("""CREATE TABLE IF NOT EXISTS auth_sessions (
            digest TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id)
            ON DELETE CASCADE, expires_at INTEGER NOT NULL)""")


def derive(password, salt):
    return hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 600_000)


def register(profile: Signup):
    password = profile.password.get_secret_value()
    email = profile.email.strip().lower()
    if (not 8 <= len(password) <= 128
            or not any(c.isupper() for c in password)
            or not any(c.isdigit() for c in password)):
        raise HTTPException(422, "Use at least 8 characters, including a capital letter and a number")
    if len(email) > 320 or email.count("@") != 1 or not all(email.split("@")):
        raise HTTPException(422, "Enter an email address")
    salt = secrets.token_bytes(16)
    encoded = salt.hex() + "." + derive(password, salt).hex()
    with closing(get_connection()) as db, db:
        db.execute("BEGIN IMMEDIATE")
        if db.execute("SELECT 1 FROM users WHERE lower(trim(email)) = ?", (email,)).fetchone():
            raise HTTPException(409, "Profile already exists")
        try:
            cursor = db.execute("""INSERT INTO users
                (name,email,age,location,role_interests,password_hash)
                VALUES (?,?,?,?,?,?)""", (profile.name, email, profile.age,
                profile.home_location, json.dumps(profile.interests), encoded))
        except sqlite3.IntegrityError as exc:
            raise HTTPException(409, "Profile conflicts with an existing profile") from exc
        uid = cursor.lastrowid
        db.executemany("INSERT INTO skills (user_id,skill_name,skill_level) VALUES (?,?,0)",
                       [(uid, skill) for skill in dict.fromkeys(profile.skills)])
        return uid


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


@router.post("/login", response_model=Session)
def login(payload: Login, response: Response):
    password = payload.password.get_secret_value()
    if len(password) > 128:
        raise HTTPException(401, "Incorrect email or password")
    with closing(get_connection()) as db, db:
        user = db.execute("SELECT id,password_hash FROM users WHERE email = ? AND password_hash IS NOT NULL",
                          (payload.email.strip().lower(),)).fetchone()
        encoded = user["password_hash"] if user else "00" * 16 + "." + "00" * 32
        salt, expected = encoded.split(".")
        matches = hmac.compare_digest(derive(password, bytes.fromhex(salt)).hex(), expected)
        if not matches or user is None:
            raise HTTPException(401, "Incorrect email or password")
        token = secrets.token_urlsafe(32)
        now = int(time.time())
        db.execute("DELETE FROM auth_sessions WHERE expires_at <= ?", (now,))
        db.execute("INSERT INTO auth_sessions VALUES (?,?,?)", (digest(token), user["id"], now + TTL))
        response.headers["Cache-Control"] = "no-store"
        return Session(user_id=user["id"], access_token=token)


Credentials = Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]


def current_user(credentials: Credentials):
    if credentials:
        with closing(get_connection()) as db:
            row = db.execute("SELECT user_id FROM auth_sessions WHERE digest = ? AND expires_at > ?",
                             (digest(credentials.credentials), int(time.time()))).fetchone()
            if row:
                return row["user_id"]
    raise HTTPException(401, "Sign in required", headers={"WWW-Authenticate": "Bearer"})


def owner(user_id: int, signed_in: Annotated[int, Depends(current_user)]):
    if user_id != signed_in:
        raise HTTPException(403, "This profile belongs to another user")


@router.post("/logout", status_code=204)
def logout(credentials: Credentials, signed_in: Annotated[int, Depends(current_user)]):
    with closing(get_connection()) as db, db:
        db.execute("DELETE FROM auth_sessions WHERE digest = ?", (digest(credentials.credentials),))
    return Response(status_code=204)
