"""
Feature engineering module for Bengaluru Smart City Traffic Congestion Predictor.
Constructs leak-free temporal, road-geometry, weather, and historical route features.
"""

from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd

DAY_MAP = {
    "Monday": 0,
    "Tuesday": 1,
    "Wednesday": 2,
    "Thursday": 3,
    "Friday": 4,
    "Saturday": 5,
    "Sunday": 6,
}

WEATHER_CATEGORIES = ["Clear", "Overcast", "Windy", "Rain", "Fog"]
ZONE_CATEGORIES = ["Central", "East", "North", "South", "West"]

# Final model input features (strictly excluding target-leaking columns like
# travel_time_index, avg_speed_kmph, travel_time_min, delay_min, congestion_level)
MODEL_FEATURE_COLUMNS = [
    "hour",
    "hour_sin",
    "hour_cos",
    "day_num",
    "is_weekend_or_holiday",
    "is_peak_hour",
    "straight_line_km",
    "road_distance_km",
    "detour_ratio",
    "lanes",
    "road_capacity_vph",
    "free_flow_speed_kmph",
    "free_flow_time_min",
    "traffic_volume_vph",
    "volume_capacity_ratio",
    "rainfall_mm",
    "is_rainy",
    "roadwork_flag",
    "incident_count",
    "hist_route_avg_vcr",
    "hist_route_avg_speed",
    "hist_origin_severe_rate",
    "weather_Clear",
    "weather_Overcast",
    "weather_Windy",
    "weather_Rain",
    "weather_Fog",
    "origin_zone_Central",
    "origin_zone_East",
    "origin_zone_North",
    "origin_zone_South",
    "origin_zone_West",
    "dest_zone_Central",
    "dest_zone_East",
    "dest_zone_North",
    "dest_zone_South",
    "dest_zone_West",
]

FEATURE_DISPLAY_NAMES = {
    "hour": "Hour of Day",
    "hour_sin": "Time of Day (Sin)",
    "hour_cos": "Time of Day (Cos)",
    "day_num": "Day of Week (0-6)",
    "is_weekend_or_holiday": "Weekend / Holiday",
    "is_peak_hour": "Peak Hour Indicator",
    "straight_line_km": "Straight-Line Distance (km)",
    "road_distance_km": "Road Distance (km)",
    "detour_ratio": "Road Detour Ratio",
    "lanes": "Number of Lanes",
    "road_capacity_vph": "Road Capacity (vph)",
    "free_flow_speed_kmph": "Free-Flow Speed (km/h)",
    "free_flow_time_min": "Free-Flow Time (min)",
    "traffic_volume_vph": "Traffic Volume (vph)",
    "volume_capacity_ratio": "Volume / Capacity Ratio",
    "rainfall_mm": "Rainfall (mm)",
    "is_rainy": "Rain Indicator",
    "roadwork_flag": "Roadwork Active",
    "incident_count": "Incident Count",
    "hist_route_avg_vcr": "Historical Route Avg V/C",
    "hist_route_avg_speed": "Historical Route Avg Speed",
    "hist_origin_severe_rate": "Origin Historical Severe Rate",
    "weather_Clear": "Weather: Clear",
    "weather_Overcast": "Weather: Overcast",
    "weather_Windy": "Weather: Windy",
    "weather_Rain": "Weather: Rain",
    "weather_Fog": "Weather: Fog",
    "origin_zone_Central": "Origin Zone: Central",
    "origin_zone_East": "Origin Zone: East",
    "origin_zone_North": "Origin Zone: North",
    "origin_zone_South": "Origin Zone: South",
    "origin_zone_West": "Origin Zone: West",
    "dest_zone_Central": "Dest Zone: Central",
    "dest_zone_East": "Dest Zone: East",
    "dest_zone_North": "Dest Zone: North",
    "dest_zone_South": "Dest Zone: South",
    "dest_zone_West": "Dest Zone: West",
}


def fit_historical_stats(train_df: pd.DataFrame) -> dict[str, Any]:
    """Compute historical traffic lookup tables strictly from the training split."""
    route_stats = (
        train_df.groupby("route_id")
        .agg(
            hist_route_avg_vcr=("volume_capacity_ratio", "mean"),
            hist_route_avg_speed=("avg_speed_kmph", "mean"),
            hist_route_avg_volume=("traffic_volume_vph", "mean"),
        )
        .to_dict(orient="index")
    )

    route_hour_volume = (
        train_df.groupby(["route_id", "hour", "is_weekend_or_holiday"])["traffic_volume_vph"]
        .mean()
        .to_dict()
    )
    # Convert tuple keys to string keys for JSON/joblib portability if needed
    route_hour_volume_str = {f"{k[0]}|{k[1]}|{k[2]}": float(v) for k, v in route_hour_volume.items()}

    origin_severe_rate = (
        train_df.assign(is_severe=(train_df["congestion_level"] == "Severe").astype(float))
        .groupby("origin")["is_severe"]
        .mean()
        .to_dict()
    )

    return {
        "route_stats": route_stats,
        "route_hour_volume": route_hour_volume_str,
        "origin_severe_rate": origin_severe_rate,
        "global_avg_vcr": float(train_df["volume_capacity_ratio"].mean()),
        "global_avg_speed": float(train_df["avg_speed_kmph"].mean()),
        "global_avg_volume": float(train_df["traffic_volume_vph"].mean()),
        "global_severe_rate": float((train_df["congestion_level"] == "Severe").mean()),
    }


def transform_features(df: pd.DataFrame, hist_stats: dict[str, Any]) -> pd.DataFrame:
    """Apply deterministic feature engineering using pre-fitted historical stats."""
    out = pd.DataFrame(index=df.index)

    hour = df["hour"].astype(float)
    out["hour"] = hour
    out["hour_sin"] = np.sin(2 * np.pi * hour / 24.0)
    out["hour_cos"] = np.cos(2 * np.pi * hour / 24.0)
    out["day_num"] = df["day_of_week"].map(DAY_MAP).fillna(0).astype(float)
    out["is_weekend_or_holiday"] = df["is_weekend_or_holiday"].astype(float)
    out["is_peak_hour"] = hour.isin([8, 9, 10, 17, 18, 19, 20]).astype(float)

    out["straight_line_km"] = df["straight_line_km"].astype(float)
    out["road_distance_km"] = df["road_distance_km"].astype(float)
    out["detour_ratio"] = np.where(
        out["straight_line_km"] > 0,
        out["road_distance_km"] / out["straight_line_km"],
        1.0,
    )
    out["lanes"] = df["lanes"].astype(float)
    out["road_capacity_vph"] = df["road_capacity_vph"].astype(float)
    out["free_flow_speed_kmph"] = df["free_flow_speed_kmph"].astype(float)
    out["free_flow_time_min"] = df["free_flow_time_min"].astype(float)
    out["traffic_volume_vph"] = df["traffic_volume_vph"].astype(float)
    out["volume_capacity_ratio"] = df["volume_capacity_ratio"].astype(float)
    out["rainfall_mm"] = df["rainfall_mm"].astype(float)
    out["is_rainy"] = (out["rainfall_mm"] > 0).astype(float)
    out["roadwork_flag"] = (df["roadwork"].astype(str).str.lower() == "yes").astype(float)
    out["incident_count"] = df["incident_count"].astype(float)

    # Historical route & origin stats
    route_stats = hist_stats["route_stats"]
    origin_rates = hist_stats["origin_severe_rate"]
    g_vcr = hist_stats["global_avg_vcr"]
    g_spd = hist_stats["global_avg_speed"]
    g_sev = hist_stats["global_severe_rate"]

    out["hist_route_avg_vcr"] = df["route_id"].map(
        lambda r: route_stats.get(r, {}).get("hist_route_avg_vcr", g_vcr)
    )
    out["hist_route_avg_speed"] = df["route_id"].map(
        lambda r: route_stats.get(r, {}).get("hist_route_avg_speed", g_spd)
    )
    out["hist_origin_severe_rate"] = df["origin"].map(
        lambda o: origin_rates.get(o, g_sev)
    )

    # One-hot encode weather & zones with fixed schema
    for w in WEATHER_CATEGORIES:
        out[f"weather_{w}"] = (df["weather"] == w).astype(float)

    for z in ZONE_CATEGORIES:
        out[f"origin_zone_{z}"] = (df["origin_zone"] == z).astype(float)

    for z in ZONE_CATEGORIES:
        out[f"dest_zone_{z}"] = (df["destination_zone"] == z).astype(float)

    return out[MODEL_FEATURE_COLUMNS]
