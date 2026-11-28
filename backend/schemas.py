from typing import Literal
from pydantic import BaseModel, Field

IssueType = Literal["Pothole", "Garbage", "Water Leakage", "Broken Streetlight", "Damaged Infrastructure", "Other"]

class ComplaintAnalysis(BaseModel):
    issue_type: IssueType
    description: str = Field(min_length=1, max_length=1000)
    severity: Literal["Low", "Medium", "High", "Unknown"]
    confidence: float = Field(ge=0, le=1)
    recommended_action: str


class CivicReportCreate(BaseModel):
    reporter_id: str
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(min_length=1, max_length=5000)
    category: IssueType = "Other"
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    media_urls: list[str] = Field(default_factory=list)
