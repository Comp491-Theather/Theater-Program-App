from pydantic import BaseModel
from typing import Literal

class CreateApplication(BaseModel):
    user_id: int
    audition_id: int

class ApplicationStatusUpdate(BaseModel):
    status: Literal["pending", "accepted", "rejected"]