"""Pydantic schemas for Smart City Traffic Congestion Predictor API."""

from __future__ import annotations

from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


class PredictionRequest(BaseModel):
    origin: str = Field(..., description="Origin junction/locality in Bengaluru")
    destination: str = Field(..., description="Destination junction/locality in Bengaluru")
    hour: int = Field(..., ge=0, le=23, description="Hour of day (0-23)")
    day_of_week: Literal[
        "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"
    ] = Field(..., description="Day of week")
    is_weekend_or_holiday: Optional[int] = Field(
        None, ge=0, le=1, description="1 if weekend/holiday, 0 otherwise (auto-derived if omitted)"
    )
    weather: Literal["Clear", "Overcast", "Windy", "Rain", "Fog"] = Field(
        "Clear", description="Weather condition"
    )
    rainfall_mm: float = Field(0.0, ge=0.0, le=200.0, description="Rainfall in mm")
    roadwork: Literal["Yes", "No"] = Field("No", description="Active roadwork on route")
    incident_count: int = Field(0, ge=0, le=20, description="Reported traffic incidents")
    traffic_volume_vph: Optional[float] = Field(
        None,
        ge=0.0,
        le=15000.0,
        description="Optional hypothetical traffic volume (vph). If omitted, historical route-hour average is used.",
    )


class ShapContribution(BaseModel):
    feature: str
    display_name: str
    feature_value: float
    shap_value: float
    direction: Literal["positive", "negative"]


class AlertInfo(BaseModel):
    severity: Literal["normal", "caution", "warning", "critical"]
    title: str
    road_or_junction: str
    congestion_category: str
    prediction_time: str
    suggested_action: str


class CongestionPredictionResponse(BaseModel):
    input_type: Literal["hypothetical_user_input"] = "hypothetical_user_input"
    route_id: str
    origin: str
    destination: str
    origin_zone: str
    destination_zone: str
    road_distance_km: float
    free_flow_speed_kmph: float
    free_flow_time_min: float
    volume_used_vph: float
    volume_source: Literal["user_provided", "historical_route_hour_avg"]
    volume_capacity_ratio: float
    predicted_congestion: Literal["Low", "Moderate", "High", "Severe"]
    probabilities: dict[str, float]
    estimated_avg_speed_kmph: float
    estimated_travel_time_min: float
    estimated_delay_min: float
    shap_explanation: dict[str, Any]
    alert: AlertInfo
    warnings: list[str]


class SpeedPredictionResponse(BaseModel):
    origin: str
    destination: str
    estimated_avg_speed_kmph: float
    free_flow_speed_kmph: float
    speed_reduction_pct: float


class TravelTimePredictionResponse(BaseModel):
    origin: str
    destination: str
    estimated_travel_time_min: float
    free_flow_time_min: float
    estimated_delay_min: float


class RouteRecommendRequest(BaseModel):
    origin: str = Field(..., description="Starting location")
    destination: str = Field(..., description="Destination location")
    optimize_for: Literal["fastest", "shortest"] = Field(
        "fastest", description="Optimize for predicted travel time or shortest road distance"
    )
    hour: int = Field(9, ge=0, le=23)
    day_of_week: Literal[
        "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"
    ] = "Monday"
    weather: Literal["Clear", "Overcast", "Windy", "Rain", "Fog"] = "Clear"
