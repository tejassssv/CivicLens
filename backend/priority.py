"""Transparent complaint priority estimates for administrator review."""

from math import isfinite


_SEVERITY_SCORE = {"low": 25.0, "medium": 55.0, "high": 85.0, "unknown": 0.0}


def _bounded_score(value: float, name: str) -> float:
    score = float(value)
    if not isfinite(score):
        raise ValueError(f"{name} must be a finite number.")
    return min(100.0, max(0.0, score))


def calculate_priority(
    severity: float | str,
    safety_risk: float,
    confirmations: float,
    waiting_time: float,
) -> float:
    """Return a 0-100 estimate using severity, risk, confirmations and wait hours."""
    if isinstance(severity, str):
        severity_score = _SEVERITY_SCORE.get(severity.strip().casefold())
        if severity_score is None:
            raise ValueError("severity must be Low, Medium, High, Unknown, or a score.")
    else:
        severity_score = _bounded_score(severity, "severity")

    risk_score = _bounded_score(safety_risk, "safety_risk")
    confirmation_score = _bounded_score(confirmations, "confirmations")
    waiting_hours = _bounded_score(waiting_time, "waiting_time")
    wait_score = min(100.0, waiting_hours / 72.0 * 100.0)

    return round(
        0.4 * severity_score
        + 0.3 * risk_score
        + 0.2 * confirmation_score
        + 0.1 * wait_score,
        2,
    )
