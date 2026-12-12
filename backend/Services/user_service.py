import json

from database import get_connection
from Models.user import UserProfile, CreateUserProfile, UserProfileUpdate

def create_user_profile(profile: CreateUserProfile) -> int:
    connection = get_connection()

    try:
        cursor = connection.cursor()
        cursor.execute(
            """INSERT INTO users (name, email, age, location, role_interests)
               VALUES (?, ?, ?, ?, ?)""",
            (
                profile.name,
                profile.email,
                profile.age,
                profile.home_location,
                json.dumps(profile.interests) if profile.interests else None
            )
        )
        user_id = cursor.lastrowid

        for skill in profile.skills:
            cursor.execute(
                """INSERT INTO skills (user_id, skill_name, skill_level)
                   VALUES (?, ?, ?)""",
                (user_id, skill, 0)
            )

        connection.commit()
        return user_id

    except Exception:
        connection.rollback()
        raise

    finally:
        connection.close()

def get_user_profile(user_id: int) -> UserProfile | None:
    connection = get_connection()

    try:
        user = connection.execute(
            "SELECT * FROM users WHERE id = ?",
            (user_id,)
        ).fetchone()

        if user is None:
            return None

        skill_rows = connection.execute(
            "SELECT skill_name FROM skills WHERE user_id = ? ORDER BY id",
            (user_id,)
        ).fetchall()

        skills = [row["skill_name"] for row in skill_rows]

        interests = []
        if user["role_interests"]:
            try:
                parsed = json.loads(user["role_interests"])
                if isinstance(parsed, list):
                    interests = parsed
                elif isinstance(parsed, str):
                    interests = [parsed]
            except (json.JSONDecodeError, TypeError):
                interests = [
                    item.strip()
                    for item in user["role_interests"].split(",")
                    if item.strip()
                ]

        return UserProfile(
            id=user["id"],
            name=user["name"],
            email=user["email"],
            age=user["age"],
            skills=skills,
            interests=interests,
            home_location=user["location"],
            avatar_url=user["avatar_url"] if "avatar_url" in user.keys() else None,
        )

    finally:
        connection.close()

def update_user_profile(
    user_id: int, updates: UserProfileUpdate
) -> UserProfile | None:
    connection = get_connection()

    try:
        user = connection.execute(
            "SELECT id FROM users WHERE id = ?",
            (user_id,)
        ).fetchone()

        if user is None:
            return None

        changes = updates.model_dump(exclude_unset=True)

        if "name" in changes and changes["name"] is not None:
            connection.execute(
                "UPDATE users SET name = ? WHERE id = ?",
                (changes["name"], user_id)
            )

        if "home_location" in changes:
            connection.execute(
                "UPDATE users SET location = ? WHERE id = ?",
                (changes["home_location"], user_id)
            )

        if "avatar_url" in changes:
            connection.execute(
                "UPDATE users SET avatar_url = ? WHERE id = ?",
                (changes["avatar_url"], user_id)
            )

        if "interests" in changes:
            connection.execute(
                "UPDATE users SET role_interests = ? WHERE id = ?",
                (
                    json.dumps(changes["interests"])
                    if changes["interests"] is not None else None,
                    user_id
                )
            )

        if "skills" in changes and changes["skills"] is not None:
            requested_skills = list(dict.fromkeys(changes["skills"]))

            existing_skills = connection.execute(
                "SELECT skill_name FROM skills WHERE user_id = ?",
                (user_id,)
            ).fetchall()

            existing_names = {
                row["skill_name"] for row in existing_skills
            }

            for skill in requested_skills:
                if skill not in existing_names:
                    connection.execute(
                        """INSERT INTO skills
                           (user_id, skill_name, skill_level)
                           VALUES (?, ?, ?)""",
                        (user_id, skill, 0)
                    )

            for skill in existing_names:
                if skill not in requested_skills:
                    connection.execute(
                        "DELETE FROM skills WHERE user_id = ? AND skill_name = ?",
                        (user_id, skill)
                    )

        connection.commit()

    except Exception:
        connection.rollback()
        raise

    finally:
        connection.close()

    return get_user_profile(user_id)