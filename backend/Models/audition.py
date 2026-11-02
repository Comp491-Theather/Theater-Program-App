
from datetime import date
from pydantic import BaseModel, Field


class Audition(BaseModel):
    id: int | None = None
    audition_name: str = Field(min_length=1)
    audition_date: date
    role: str = Field(min_length=1)
    location: str | None = None
    role_type: str = Field(min_length=1)
    required_skills: list[str] = Field(default_factory=list)
    application_deadline: date