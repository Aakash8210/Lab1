"""
Data preprocessing module for Bengaluru Smart City Traffic Congestion Predictor.
Handles CSV loading, dtype validation, mixed-type cleaning, missing/duplicate/outlier
analysis, timestamp parsing, and time-aware train/val/test splitting.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

CONGESTION_ORDER = ["Low", "Moderate", "High", "Severe"]
CONGESTION_MAP = {label: idx for idx, label in enumerate(CONGESTION_ORDER)}
INV_CONGESTION_MAP = {idx: label for idx, label in enumerate(CONGESTION_ORDER)}


def load_and_clean_data(csv_path: str | Path) -> tuple[pd.DataFrame, dict[str, Any]]:
    """Load traffic CSV, clean anomalies, and produce a comprehensive data quality report."""
    csv_path = Path(csv_path)
    raw_df = pd.read_csv(csv_path, low_memory=False)
    raw_rows, raw_cols = raw_df.shape

    warnings: list[str] = []

    # 1. Missing values before cleaning
    missing_before = {col: int(cnt) for col, cnt in raw_df.isnull().sum().items()}

    # 2. Duplicate records
    dup_count = int(raw_df.duplicated().sum())
    df = raw_df.drop_duplicates().copy()
    if dup_count > 0:
        warnings.append(f"Removed {dup_count} duplicate rows.")

    # 3. Timestamp conversion
    df["timestamp"] = pd.to_datetime(df["timestamp"], errors="coerce")
    invalid_ts = int(df["timestamp"].isnull().sum())
    if invalid_ts > 0:
        warnings.append(f"Dropped {invalid_ts} rows with unparseable timestamps.")
        df = df.dropna(subset=["timestamp"]).copy()

    # 4. Clean mixed-type is_weekend_or_holiday (dataset has 1 whitespace value ' ')
    raw_wh = df["is_weekend_or_holiday"].astype(str).str.strip()
    invalid_wh_mask = ~raw_wh.isin(["0", "1"])
    invalid_wh_count = int(invalid_wh_mask.sum())
    if invalid_wh_count > 0:
        warnings.append(
            f"Cleaned {invalid_wh_count} invalid/blank value(s) in 'is_weekend_or_holiday' "
            f"by deriving from day_of_week (Saturday/Sunday -> 1, else 0)."
        )
        derived_wh = df["day_of_week"].isin(["Saturday", "Sunday"]).astype(int)
        df["is_weekend_or_holiday"] = np.where(
            invalid_wh_mask, derived_wh, pd.to_numeric(raw_wh, errors="coerce")
        ).astype(int)
    else:
        df["is_weekend_or_holiday"] = raw_wh.astype(int)

    # 5. Clean string columns
    for col in ["day_of_week", "route_id", "origin", "destination", "origin_zone", "destination_zone", "weather", "roadwork", "congestion_level"]:
        if col in df.columns:
            df[col] = df[col].astype(str).str.strip()

    # 6. Numeric validation & invalid value checks
    numeric_cols = [
        "hour", "straight_line_km", "road_distance_km", "lanes", "road_capacity_vph",
        "free_flow_speed_kmph", "traffic_volume_vph", "volume_capacity_ratio",
        "rainfall_mm", "incident_count", "avg_speed_kmph", "travel_time_min",
        "free_flow_time_min", "travel_time_index", "delay_min",
    ]
    invalid_numeric_counts: dict[str, int] = {}
    for col in numeric_cols:
        df[col] = pd.to_numeric(df[col], errors="coerce")
        neg_cnt = int((df[col] < 0).sum())
        if neg_cnt > 0:
            invalid_numeric_counts[col] = neg_cnt
            warnings.append(f"Found {neg_cnt} negative values in {col}; clipped to 0.")
            df[col] = df[col].clip(lower=0)

    # 7. Outlier analysis using IQR on key numeric columns
    outlier_summary: dict[str, dict[str, Any]] = {}
    for col in ["traffic_volume_vph", "avg_speed_kmph", "travel_time_min", "delay_min", "rainfall_mm", "travel_time_index"]:
        q1 = float(df[col].quantile(0.25))
        q3 = float(df[col].quantile(0.75))
        iqr = q3 - q1
        lower = q1 - 1.5 * iqr
        upper = q3 + 1.5 * iqr
        outlier_cnt = int(((df[col] < lower) | (df[col] > upper)).sum())
        outlier_summary[col] = {
            "q1": round(q1, 2),
            "q3": round(q3, 2),
            "iqr": round(iqr, 2),
            "lower_bound": round(lower, 2),
            "upper_bound": round(upper, 2),
            "outlier_count": outlier_cnt,
            "outlier_pct": round(outlier_cnt / len(df) * 100, 2),
        }

    # 8. Geographic coordinate check
    has_coordinates = "latitude" in df.columns and "longitude" in df.columns
    if not has_coordinates:
        warnings.append(
            "Dataset does not contain 'latitude' or 'longitude' columns. "
            "Map visualization uses reference Bengaluru locality coordinates for the 60 named junctions."
        )

    # 9. Sort chronologically for time-aware operations
    df = df.sort_values(["timestamp", "record_id"]).reset_index(drop=True)

    # 10. Target encoding
    df["congestion_target"] = df["congestion_level"].map(CONGESTION_MAP)

    quality_report: dict[str, Any] = {
        "raw_shape": {"rows": raw_rows, "columns": raw_cols},
        "cleaned_shape": {"rows": int(df.shape[0]), "columns": int(df.shape[1])},
        "duplicate_rows_removed": dup_count,
        "missing_values_before": missing_before,
        "missing_values_after": {col: int(cnt) for col, cnt in df.isnull().sum().items()},
        "invalid_values_cleaned": {
            "is_weekend_or_holiday": invalid_wh_count,
            "invalid_timestamps": invalid_ts,
            "negative_numerics": invalid_numeric_counts,
        },
        "outlier_analysis": outlier_summary,
        "date_range": {
            "min": df["timestamp"].min().isoformat(),
            "max": df["timestamp"].max().isoformat(),
            "unique_days": int(df["date"].nunique()),
            "unique_timestamps": int(df["timestamp"].nunique()),
        },
        "unique_routes": int(df["route_id"].nunique()),
        "unique_locations": int(df["origin"].nunique()),
        "has_coordinates": has_coordinates,
        "class_distribution": {
            k: int(v) for k, v in df["congestion_level"].value_counts().to_dict().items()
        },
        "warnings": warnings,
    }

    return df, quality_report


def time_based_split(
    df: pd.DataFrame, train_frac: float = 0.70, val_frac: float = 0.15
) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame, dict[str, Any]]:
    """Split chronologically by unique timestamps to prevent data leakage."""
    unique_ts = np.sort(df["timestamp"].unique())
    n_ts = len(unique_ts)
    train_end_idx = int(n_ts * train_frac)
    val_end_idx = int(n_ts * (train_frac + val_frac))

    train_cutoff = unique_ts[train_end_idx - 1]
    val_cutoff = unique_ts[val_end_idx - 1]

    train_df = df[df["timestamp"] <= train_cutoff].copy()
    val_df = df[(df["timestamp"] > train_cutoff) & (df["timestamp"] <= val_cutoff)].copy()
    test_df = df[df["timestamp"] > val_cutoff].copy()

    split_info = {
        "strategy": "Chronological time-based split (no shuffling across time)",
        "train_rows": int(len(train_df)),
        "val_rows": int(len(val_df)),
        "test_rows": int(len(test_df)),
        "train_period": f"{train_df['timestamp'].min()} to {train_df['timestamp'].max()}",
        "val_period": f"{val_df['timestamp'].min()} to {val_df['timestamp'].max()}",
        "test_period": f"{test_df['timestamp'].min()} to {test_df['timestamp'].max()}",
    }
    return train_df, val_df, test_df, split_info


if __name__ == "__main__":
    data_path = Path(__file__).resolve().parent.parent / "data" / "traffic_data.csv"
    cleaned, report = load_and_clean_data(data_path)
    print(json.dumps(report, indent=2))
