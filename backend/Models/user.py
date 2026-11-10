from pydantic import BaseModel, Field


class UserProfile(BaseModel):
    id: int | None = None
    name: str = Field(min_length=1)
    skills: list[str] = Field(default_factory=list)
    interests: list[str] = Field(default_factory=list)
    home_location: str | None = None


class UserProfileUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1)
    skills: list[str] | None = None
    interests: list[str] | None = None
    home_location: str | None = None
