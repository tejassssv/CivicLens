from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


IssueType = Literal[
    "Pothole",
    "Road Damage",
    "Garbage",
    "Garbage Accumulation",
    "Water Leakage",
    "Drainage Blockage",
    "Broken Streetlight",
    "Streetlight Failure",
    "Damaged Infrastructure",
    "Open Manhole",
    "Other",
]
Severity = Literal["Low", "Medium", "High", "Unknown"]
ComplaintStatus = Literal[
    "Submitted",
    "Acknowledged",
    "In Review",
    "In Progress",
    "Resolved",
    "Rejected",
]

_ISSUE_ALIASES = {
    "garbage accumulation": "Garbage Accumulation",
    "waste": "Garbage",
    "streetlight failure": "Streetlight Failure",
    "broken streetlight": "Broken Streetlight",
    "road damage": "Road Damage",
    "drainage blockage": "Drainage Blockage",
    "open manhole": "Open Manhole",
    "water leak": "Water Leakage",
}


def _normalize_issue_type(value: object) -> object:
    if isinstance(value, str):
        return _ISSUE_ALIASES.get(value.strip().casefold(), value.strip().title())
    return value


def _normalize_severity(value: object) -> object:
    if isinstance(value, str):
        return {"low": "Low", "medium": "Medium", "high": "High", "unknown": "Unknown"}.get(
            value.strip().casefold(), value
        )
    return value


def _normalize_status(value: object) -> object:
    if isinstance(value, str):
        statuses = {status.casefold(): status for status in ComplaintStatus.__args__}
        return statuses.get(value.strip().casefold(), value)
    return value


class APIModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class ComplaintAnalysis(APIModel):
    model_config = ConfigDict(extra="ignore", str_strip_whitespace=True)

    issue_type: IssueType
    description: str = Field(min_length=1, max_length=1000)
    severity: Severity
    confidence: float = Field(ge=0, le=1)
    recommended_action: str = Field(min_length=1, max_length=1000)

    @field_validator("issue_type", mode="before")
    @classmethod
    def normalize_issue_type(cls, value: object) -> object:
        return _normalize_issue_type(value)

    @field_validator("severity", mode="before")
    @classmethod
    def normalize_severity(cls, value: object) -> object:
        return _normalize_severity(value)


class ComplaintSubmission(APIModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    issue_type: IssueType | None = None
    description: str | None = Field(default=None, min_length=1, max_length=1000)
    severity: Severity = "Unknown"
    confidence: float = Field(default=0.0, ge=0, le=1)
    safety_risk: float = Field(default=0.0, ge=0, le=100)

    @field_validator("issue_type", mode="before")
    @classmethod
    def normalize_issue_type(cls, value: object) -> object:
        return _normalize_issue_type(value)

    @field_validator("severity", mode="before")
    @classmethod
    def normalize_severity(cls, value: object) -> object:
        return _normalize_severity(value)


class ComplaintUpdate(APIModel):
    status: ComplaintStatus | None = None
    severity: Severity | None = None
    description: str | None = Field(default=None, min_length=1, max_length=1000)
    issue_type: IssueType | None = None
    safety_risk: float | None = Field(default=None, ge=0, le=100)
    confirmation_count: int | None = Field(default=None, ge=0)

    @field_validator("status", mode="before")
    @classmethod
    def normalize_status(cls, value: object) -> object:
        return _normalize_status(value)

    @field_validator("issue_type", mode="before")
    @classmethod
    def normalize_issue_type(cls, value: object) -> object:
        return _normalize_issue_type(value)

    @field_validator("severity", mode="before")
    @classmethod
    def normalize_severity(cls, value: object) -> object:
        return _normalize_severity(value)

    @model_validator(mode="after")
    def require_at_least_one_update(self):
        if not any(value is not None for value in self.model_dump().values()):
            raise ValueError("Provide at least one field to update.")
        return self


class ComplaintResponse(APIModel):
    id: UUID
    issue_type: IssueType
    description: str
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    severity: Severity
    confidence: float = Field(ge=0, le=1)
    safety_risk: float = Field(ge=0, le=100)
    confirmation_count: int = Field(ge=0)
    priority_score: float = Field(ge=0, le=100)
    status: ComplaintStatus
    image_url: str | None = None
    recommended_action: str | None = None
    possible_duplicates: list[UUID] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class ComplaintListResponse(APIModel):
    items: list[ComplaintResponse]
    total: int = Field(ge=0)
    limit: int = Field(ge=1)
    offset: int = Field(ge=0)


class DashboardStats(APIModel):
    total: int = Field(ge=0)
    submitted: int = Field(ge=0)
    acknowledged: int = Field(ge=0)
    in_review: int = Field(ge=0)
    in_progress: int = Field(ge=0)
    resolved: int = Field(ge=0)
    rejected: int = Field(ge=0)
    by_issue_type: dict[str, int] = Field(default_factory=dict)
