"""
Data service: loads cleaned traffic dataset once at startup, caches reports,
and computes filtered dashboard KPIs, analytics charts, hotspot rankings,
location summaries, and dataset explorer views.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Optional

import numpy as np
import pandas as pd

from app.services.bengaluru_coords import BENGALURU_COORDINATES
from ml.preprocessing import CONGESTION_ORDER, load_and_clean_data

BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
DATA_PATH = BACKEND_DIR / "data" / "traffic_data.csv"
SAVED_DIR = BACKEND_DIR / "saved_models"


class DataService:
    def __init__(self) -> None:
        self.df: pd.DataFrame = pd.DataFrame()
        self.quality_report: dict[str, Any] = {}
        self.evaluation_report: dict[str, Any] = {}
        self.route_meta: dict[tuple[str, str], dict[str, Any]] = {}
        self.locations: list[str] = []
        self.initialized = False

    def initialize(self) -> None:
        if self.initialized:
            return
        self.df, self.quality_report = load_and_clean_data(DATA_PATH)

        eval_path = SAVED_DIR / "evaluation_report.json"
        if eval_path.exists():
            with open(eval_path) as f:
                self.evaluation_report = json.load(f)

        # Build route metadata lookup for (origin, destination)
        route_cols = [
            "route_id",
            "origin",
            "destination",
            "origin_zone",
            "destination_zone",
            "straight_line_km",
            "road_distance_km",
            "lanes",
            "road_capacity_vph",
            "free_flow_speed_kmph",
            "free_flow_time_min",
        ]
        unique_routes = self.df[route_cols].drop_duplicates(subset=["origin", "destination"])
        for row in unique_routes.to_dict(orient="records"):
            self.route_meta[(row["origin"], row["destination"])] = row

        self.locations = sorted(self.df["origin"].unique().tolist())
        self.initialized = True

    def _filter_df(
        self,
        date: Optional[str] = None,
        hour: Optional[int] = None,
        origin: Optional[str] = None,
        destination: Optional[str] = None,
        zone: Optional[str] = None,
        congestion_level: Optional[str] = None,
    ) -> pd.DataFrame:
        dff = self.df
        if date:
            dff = dff[dff["date"] == date]
        if hour is not None:
            dff = dff[dff["hour"] == hour]
        if origin:
            dff = dff[dff["origin"] == origin]
        if destination:
            dff = dff[dff["destination"] == destination]
        if zone:
            dff = dff[dff["origin_zone"] == zone]
        if congestion_level:
            dff = dff[dff["congestion_level"] == congestion_level]
        return dff

    def get_dashboard_summary(
        self,
        date: Optional[str] = None,
        hour: Optional[int] = None,
        origin: Optional[str] = None,
        zone: Optional[str] = None,
        congestion_level: Optional[str] = None,
        model_ready: bool = True,
    ) -> dict[str, Any]:
        dff = self._filter_df(
            date=date, hour=hour, origin=origin, zone=zone, congestion_level=congestion_level
        )
        if dff.empty:
            return {
                "total_records": 0,
                "monitored_locations": 0,
                "monitored_routes": 0,
                "avg_speed_kmph": 0.0,
                "avg_traffic_volume_vph": 0.0,
                "high_severe_records": 0,
                "high_severe_pct": 0.0,
                "high_severe_locations": 0,
                "avg_delay_min": 0.0,
                "model_status": "Ready (Joblib Loaded)" if model_ready else "Not Loaded",
                "data_freshness": "Historical Dataset (2026-01-05 to 2026-02-01)",
            }

        high_severe = dff[dff["congestion_level"].isin(["High", "Severe"])]
        loc_hs_rates = (
            dff.assign(hs=dff["congestion_level"].isin(["High", "Severe"]).astype(int))
            .groupby("origin")["hs"]
            .mean()
        )
        congested_locs = int((loc_hs_rates >= 0.30).sum())

        return {
            "total_records": int(len(dff)),
            "monitored_locations": int(dff["origin"].nunique()),
            "monitored_routes": int(dff["route_id"].nunique()),
            "avg_speed_kmph": round(float(dff["avg_speed_kmph"].mean()), 2),
            "avg_traffic_volume_vph": round(float(dff["traffic_volume_vph"].mean()), 1),
            "high_severe_records": int(len(high_severe)),
            "high_severe_pct": round(len(high_severe) / len(dff) * 100.0, 2),
            "high_severe_locations": congested_locs,
            "avg_delay_min": round(float(dff["delay_min"].mean()), 2),
            "model_status": "Ready (Joblib Loaded)" if model_ready else "Not Loaded",
            "data_freshness": "Historical Dataset (2026-01-05 to 2026-02-01)",
        }

    def get_traffic_analytics(
        self,
        date: Optional[str] = None,
        hour: Optional[int] = None,
        origin: Optional[str] = None,
        zone: Optional[str] = None,
        congestion_level: Optional[str] = None,
    ) -> dict[str, Any]:
        dff = self._filter_df(
            date=date, hour=hour, origin=origin, zone=zone, congestion_level=congestion_level
        )
        if dff.empty:
            return {
                "time_series": [],
                "congestion_distribution": [],
                "hourly_patterns": [],
                "weekday_vs_weekend": [],
                "zone_comparison": [],
                "weather_patterns": [],
                "top_congested_locations": [],
                "filter_options": self._get_filter_options(),
            }

        # 1 & 2. Traffic volume & avg speed over time (daily)
        ts_df = (
            dff.groupby("date", as_index=False)
            .agg(
                avg_volume=("traffic_volume_vph", "mean"),
                avg_speed=("avg_speed_kmph", "mean"),
                avg_delay=("delay_min", "mean"),
                records=("record_id", "count"),
            )
            .sort_values("date")
        )
        time_series = [
            {
                "date": r["date"],
                "avg_volume": round(float(r["avg_volume"]), 1),
                "avg_speed": round(float(r["avg_speed"]), 2),
                "avg_delay": round(float(r["avg_delay"]), 2),
                "records": int(r["records"]),
            }
            for r in ts_df.to_dict(orient="records")
        ]

        # 3. Congestion distribution
        dist_counts = dff["congestion_level"].value_counts().to_dict()
        total_n = len(dff)
        congestion_distribution = [
            {
                "level": lvl,
                "count": int(dist_counts.get(lvl, 0)),
                "percentage": round(dist_counts.get(lvl, 0) / total_n * 100.0, 2),
            }
            for lvl in CONGESTION_ORDER
        ]

        # 4. Hourly traffic patterns
        hr_df = (
            dff.groupby("hour", as_index=False)
            .agg(
                avg_volume=("traffic_volume_vph", "mean"),
                avg_speed=("avg_speed_kmph", "mean"),
                avg_vcr=("volume_capacity_ratio", "mean"),
                severe_pct=("congestion_level", lambda s: (s == "Severe").mean() * 100.0),
            )
            .sort_values("hour")
        )
        hourly_patterns = [
            {
                "hour": int(r["hour"]),
                "label": f"{int(r['hour']):02d}:00",
                "avg_volume": round(float(r["avg_volume"]), 1),
                "avg_speed": round(float(r["avg_speed"]), 2),
                "avg_vcr": round(float(r["avg_vcr"]), 3),
                "severe_pct": round(float(r["severe_pct"]), 2),
            }
            for r in hr_df.to_dict(orient="records")
        ]

        # 5. Weekday vs Weekend
        ww_df = dff.groupby("is_weekend_or_holiday", as_index=False).agg(
            avg_volume=("traffic_volume_vph", "mean"),
            avg_speed=("avg_speed_kmph", "mean"),
            avg_delay=("delay_min", "mean"),
            high_severe_pct=(
                "congestion_level",
                lambda s: s.isin(["High", "Severe"]).mean() * 100.0,
            ),
        )
        weekday_vs_weekend = [
            {
                "category": "Weekend / Holiday" if int(r["is_weekend_or_holiday"]) == 1 else "Weekday",
                "avg_volume": round(float(r["avg_volume"]), 1),
                "avg_speed": round(float(r["avg_speed"]), 2),
                "avg_delay": round(float(r["avg_delay"]), 2),
                "high_severe_pct": round(float(r["high_severe_pct"]), 2),
            }
            for r in ww_df.to_dict(orient="records")
        ]

        # 6. Zone-wise congestion comparison
        zone_df = dff.groupby("origin_zone", as_index=False).agg(
            avg_volume=("traffic_volume_vph", "mean"),
            avg_speed=("avg_speed_kmph", "mean"),
            avg_delay=("delay_min", "mean"),
            high_severe_pct=(
                "congestion_level",
                lambda s: s.isin(["High", "Severe"]).mean() * 100.0,
            ),
        )
        zone_comparison = [
            {
                "zone": r["origin_zone"],
                "avg_volume": round(float(r["avg_volume"]), 1),
                "avg_speed": round(float(r["avg_speed"]), 2),
                "avg_delay": round(float(r["avg_delay"]), 2),
                "high_severe_pct": round(float(r["high_severe_pct"]), 2),
            }
            for r in zone_df.to_dict(orient="records")
        ]

        # 7. Weather vs traffic patterns
        w_df = dff.groupby("weather", as_index=False).agg(
            avg_volume=("traffic_volume_vph", "mean"),
            avg_speed=("avg_speed_kmph", "mean"),
            avg_delay=("delay_min", "mean"),
            high_severe_pct=(
                "congestion_level",
                lambda s: s.isin(["High", "Severe"]).mean() * 100.0,
            ),
            records=("record_id", "count"),
        )
        weather_patterns = [
            {
                "weather": r["weather"],
                "avg_volume": round(float(r["avg_volume"]), 1),
                "avg_speed": round(float(r["avg_speed"]), 2),
                "avg_delay": round(float(r["avg_delay"]), 2),
                "high_severe_pct": round(float(r["high_severe_pct"]), 2),
                "records": int(r["records"]),
            }
            for r in w_df.to_dict(orient="records")
        ]

        # 8. Top 10 congested locations
        hotspots = self.get_hotspots(limit=10, df_override=dff)["hotspots"]

        # 9. Hourly congestion heatmap (hour x congestion_level %)
        hm_ct = pd.crosstab(dff["hour"], dff["congestion_level"], normalize="index") * 100.0
        hourly_heatmap = []
        for hr in sorted(dff["hour"].unique().tolist()):
            row_data = hm_ct.loc[hr] if hr in hm_ct.index else {}
            hourly_heatmap.append(
                {
                    "hour": int(hr),
                    "label": f"{int(hr):02d}:00",
                    "Low": round(float(row_data.get("Low", 0.0)), 1),
                    "Moderate": round(float(row_data.get("Moderate", 0.0)), 1),
                    "High": round(float(row_data.get("High", 0.0)), 1),
                    "Severe": round(float(row_data.get("Severe", 0.0)), 1),
                }
            )

        return {
            "time_series": time_series,
            "congestion_distribution": congestion_distribution,
            "hourly_patterns": hourly_patterns,
            "hourly_heatmap": hourly_heatmap,
            "weekday_vs_weekend": weekday_vs_weekend,
            "zone_comparison": zone_comparison,
            "weather_patterns": weather_patterns,
            "top_congested_locations": hotspots,
            "filter_options": self._get_filter_options(),
        }

    def _get_filter_options(self) -> dict[str, Any]:
        return {
            "dates": sorted(self.df["date"].unique().tolist()),
            "hours": sorted([int(h) for h in self.df["hour"].unique().tolist()]),
            "zones": sorted(self.df["origin_zone"].unique().tolist()),
            "locations": self.locations,
            "congestion_levels": CONGESTION_ORDER,
        }

    def get_hotspots(
        self, limit: int = 20, df_override: Optional[pd.DataFrame] = None
    ) -> dict[str, Any]:
        """
        Rank junctions by Congestion Severity Index:
        Score = (Severe_pct * 1.0) + (High_pct * 0.6)
        """
        dff = df_override if df_override is not None else self.df
        if dff.empty:
            return {"metric_definition": "", "hotspots": []}

        grouped = dff.groupby(["origin", "origin_zone"], as_index=False).agg(
            total_records=("record_id", "count"),
            avg_speed_kmph=("avg_speed_kmph", "mean"),
            avg_volume_vph=("traffic_volume_vph", "mean"),
            avg_delay_min=("delay_min", "mean"),
            avg_vcr=("volume_capacity_ratio", "mean"),
            severe_pct=("congestion_level", lambda s: (s == "Severe").mean() * 100.0),
            high_pct=("congestion_level", lambda s: (s == "High").mean() * 100.0),
            moderate_pct=("congestion_level", lambda s: (s == "Moderate").mean() * 100.0),
            low_pct=("congestion_level", lambda s: (s == "Low").mean() * 100.0),
        )
        grouped["high_severe_pct"] = grouped["severe_pct"] + grouped["high_pct"]
        grouped["severity_score"] = grouped["severe_pct"] * 1.0 + grouped["high_pct"] * 0.6
        grouped = grouped.sort_values("severity_score", ascending=False).head(limit)

        hotspots = []
        for rank, r in enumerate(grouped.to_dict(orient="records"), start=1):
            loc = r["origin"]
            lat, lon = BENGALURU_COORDINATES.get(loc, (12.9716, 77.5946))
            hotspots.append(
                {
                    "rank": rank,
                    "location": loc,
                    "zone": r["origin_zone"],
                    "latitude": lat,
                    "longitude": lon,
                    "total_records": int(r["total_records"]),
                    "severity_score": round(float(r["severity_score"]), 2),
                    "severe_pct": round(float(r["severe_pct"]), 2),
                    "high_pct": round(float(r["high_pct"]), 2),
                    "high_severe_pct": round(float(r["high_severe_pct"]), 2),
                    "moderate_pct": round(float(r["moderate_pct"]), 2),
                    "low_pct": round(float(r["low_pct"]), 2),
                    "avg_speed_kmph": round(float(r["avg_speed_kmph"]), 2),
                    "avg_volume_vph": round(float(r["avg_volume_vph"]), 1),
                    "avg_delay_min": round(float(r["avg_delay_min"]), 2),
                    "avg_vcr": round(float(r["avg_vcr"]), 3),
                }
            )

        return {
            "metric_definition": "Congestion Severity Score = (% Severe * 1.0) + (% High * 0.6) computed from historical dataset observations.",
            "hotspots": hotspots,
        }

    def get_locations_map_data(
        self,
        hour: Optional[int] = None,
        date: Optional[str] = None,
        congestion_level: Optional[str] = None,
    ) -> dict[str, Any]:
        dff = self._filter_df(hour=hour, date=date, congestion_level=congestion_level)
        if dff.empty:
            return {
                "data_freshness": "Historical Dataset (2026-01-05 to 2026-02-01)",
                "coordinates_note": (
                    "Raw CSV does not include latitude/longitude columns. Marker positions use "
                    "reference Bengaluru locality coordinates for the 60 named junctions."
                ),
                "locations": [],
            }
        grouped = dff.groupby(["origin", "origin_zone"], as_index=False).agg(
            total_records=("record_id", "count"),
            avg_speed_kmph=("avg_speed_kmph", "mean"),
            avg_volume_vph=("traffic_volume_vph", "mean"),
            avg_delay_min=("delay_min", "mean"),
            avg_vcr=("volume_capacity_ratio", "mean"),
            dominant_congestion=("congestion_level", lambda s: s.mode().iloc[0]),
            severe_pct=("congestion_level", lambda s: (s == "Severe").mean() * 100.0),
            high_pct=("congestion_level", lambda s: (s == "High").mean() * 100.0),
        )
        items = []
        for r in grouped.to_dict(orient="records"):
            loc = r["origin"]
            lat, lon = BENGALURU_COORDINATES.get(loc, (12.9716, 77.5946))
            items.append(
                {
                    "location": loc,
                    "zone": r["origin_zone"],
                    "latitude": lat,
                    "longitude": lon,
                    "total_records": int(r["total_records"]),
                    "avg_speed_kmph": round(float(r["avg_speed_kmph"]), 2),
                    "avg_volume_vph": round(float(r["avg_volume_vph"]), 1),
                    "avg_delay_min": round(float(r["avg_delay_min"]), 2),
                    "avg_vcr": round(float(r["avg_vcr"]), 3),
                    "dominant_congestion": r["dominant_congestion"],
                    "high_severe_pct": round(float(r["severe_pct"] + r["high_pct"]), 2),
                }
            )

        return {
            "data_freshness": "Historical Dataset (2026-01-05 to 2026-02-01)",
            "coordinates_note": (
                "Raw CSV does not include latitude/longitude columns. Marker positions use "
                "reference Bengaluru locality coordinates for the 60 named junctions."
            ),
            "locations": items,
        }

    def get_traffic_history(
        self, origin: Optional[str] = None, destination: Optional[str] = None, limit: int = 100
    ) -> list[dict[str, Any]]:
        dff = self._filter_df(origin=origin, destination=destination)
        dff = dff.sort_values("timestamp", ascending=False).head(limit)
        records = dff.copy()
        records["timestamp"] = records["timestamp"].dt.strftime("%Y-%m-%d %H:%M")
        return records.to_dict(orient="records")

    def get_dataset_preview(
        self,
        page: int = 1,
        page_size: int = 25,
        origin: Optional[str] = None,
        congestion_level: Optional[str] = None,
        weather: Optional[str] = None,
        search: Optional[str] = None,
        sort_by: Optional[str] = None,
        sort_dir: str = "asc",
    ) -> dict[str, Any]:
        dff = self._filter_df(origin=origin, congestion_level=congestion_level)
        if weather:
            dff = dff[dff["weather"] == weather]
        if search:
            q = search.strip().lower()
            mask = (
                dff["origin"].str.lower().str.contains(q, na=False)
                | dff["destination"].str.lower().str.contains(q, na=False)
                | dff["route_id"].str.lower().str.contains(q, na=False)
                | dff["weather"].str.lower().str.contains(q, na=False)
            )
            dff = dff[mask]
        if sort_by and sort_by in dff.columns:
            dff = dff.sort_values(by=sort_by, ascending=(sort_dir != "desc"))
        total = int(len(dff))
        start = max((page - 1) * page_size, 0)
        end = start + page_size
        slice_df = dff.iloc[start:end].copy()
        slice_df["timestamp"] = slice_df["timestamp"].dt.strftime("%Y-%m-%d %H:%M")
        return {
            "total": total,
            "page": page,
            "page_size": page_size,
            "total_pages": max(1, (total + page_size - 1) // page_size),
            "rows": slice_df.to_dict(orient="records"),
        }

    def get_dataset_columns(self) -> list[dict[str, Any]]:
        cols = []
        for col in self.df.columns:
            if col == "congestion_target":
                continue
            s = self.df[col]
            cols.append(
                {
                    "name": col,
                    "dtype": str(s.dtype),
                    "non_null": int(s.notnull().sum()),
                    "null_count": int(s.isnull().sum()),
                    "unique_count": int(s.nunique()),
                    "sample_value": str(s.iloc[0]) if len(s) > 0 else "",
                }
            )
        return cols


data_service = DataService()
