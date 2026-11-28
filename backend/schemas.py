from typing import Literal
from pydantic import BaseModel, Field

IssueType = Literal["Pothole", "Garbage", "Water Leakage", "Broken Streetlight", "Damaged Infrastructure", "Other"]

class ComplaintAnalysis(BaseModel):
    issue_type: IssueType
    description: str = Field(min_length=1, max_length=1000)
    severity: Literal["Low", "Medium", "High", "Unknown"]
    confidence: float = Field(ge=0, le=1)
    recommended_action: str
