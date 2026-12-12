from pydantic import BaseModel, Field

class CreateUserProfile(BaseModel):
    name: str = Field(min_length=1)
    email: str = Field(min_length=1)
    age: int = Field(ge=0)
    skills: list[str] = Field(default_factory=list)
    interests: list[str] = Field(default_factory=list)
    home_location: str | None = None

class UserProfile(BaseModel):
    id: int | None = None
    name: str
    email: str
    age: int
    skills: list[str] = Field(default_factory=list)
    interests: list[str] = Field(default_factory=list)
    home_location: str | None = None
    avatar_url: str | None = None  # profile picture, from POST /upload/image


class UserProfileUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1)
    skills: list[str] | None = None
    interests: list[str] | None = None
    home_location: str | None = None
    # A link from POST /upload/image, or null to remove the picture.
    avatar_url: str | None = Field(default=None, max_length=500, pattern=r"^https://")
