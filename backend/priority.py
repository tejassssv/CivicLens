"""Prototype prioritization; administrators must review/override it."""

def calculate_priority(severity: float, safety_risk: float, confirmations: float, waiting_time: float) -> float:
    values = [max(0.0, min(100.0, x)) for x in (severity, safety_risk, confirmations, waiting_time)]
    s, r, c, t = values
    return round(0.4 * s + 0.3 * r + 0.2 * c + 0.1 * t, 2)
