"""
ML Prediction Service: loads joblib-persisted XGBoost, Random Forest, historical stats,
and initializes SHAP TreeExplainer at startup (no retraining on request).
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

import joblib
import pandas as pd
import shap

from app.schemas.traffic import AlertInfo, CongestionPredictionResponse, PredictionRequest
from app.services.data_service import DataService
from ml.explainability import explain_single_prediction
from ml.feature_engineering import transform_features
from ml.preprocessing import CONGESTION_ORDER

BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
SAVED_DIR = BACKEND_DIR / "saved_models"


class MLService:
    def __init__(self) -> None:
        self.xgb_clf: Any = None
        self.xgb_reg_speed: Any = None
        self.xgb_reg_time: Any = None
        self.hist_stats: dict[str, Any] = {}
        self.shap_explainer: Any = None
        self.initialized = False

    def initialize(self) -> None:
        if self.initialized:
            return
        self.xgb_clf = joblib.load(SAVED_DIR / "xgb_classifier.joblib")
        self.xgb_reg_speed = joblib.load(SAVED_DIR / "xgb_reg_speed.joblib")
        self.xgb_reg_time = joblib.load(SAVED_DIR / "xgb_reg_time.joblib")
        self.hist_stats = joblib.load(SAVED_DIR / "hist_stats.joblib")
        self.shap_explainer = shap.TreeExplainer(self.xgb_clf)
        self.initialized = True

    def _build_feature_row(
        self, req: PredictionRequest, data_svc: DataService
    ) -> tuple[pd.DataFrame, dict[str, Any], float, str, float, list[str]]:
        meta = data_svc.route_meta.get((req.origin, req.destination))
        if not meta:
            raise ValueError(
                f"Route '{req.origin}' -> '{req.destination}' not found in Bengaluru dataset."
            )

        warnings: list[str] = []
        is_wh = (
            req.is_weekend_or_holiday
            if req.is_weekend_or_holiday is not None
            else (1 if req.day_of_week in ("Saturday", "Sunday") else 0)
        )

        if req.traffic_volume_vph is not None:
            vol = float(req.traffic_volume_vph)
            vol_source = "user_provided"
        else:
            key = f"{meta['route_id']}|{req.hour}|{is_wh}"
            if key in self.hist_stats.get("route_hour_volume", {}):
                vol = float(self.hist_stats["route_hour_volume"][key])
            else:
                vol = float(
                    self.hist_stats["route_stats"]
                    .get(meta["route_id"], {})
                    .get("hist_route_avg_volume", self.hist_stats["global_avg_volume"])
                )
            vol_source = "historical_route_hour_avg"

        cap = float(meta["road_capacity_vph"])
        vcr = round(vol / cap, 4) if cap > 0 else 0.0

        if vcr > 1.0:
            warnings.append(
                f"Hypothetical volume ({vol:.0f} vph) exceeds road capacity ({cap:.0f} vph, V/C={vcr:.2f})."
            )
        if req.weather == "Rain" and req.rainfall_mm == 0:
            warnings.append("Weather is set to Rain with 0 mm rainfall; consider specifying rainfall_mm.")
        if req.incident_count > 0:
            warnings.append(f"{req.incident_count} traffic incident(s) factored into prediction.")

        row_df = pd.DataFrame(
            [
                {
                    "route_id": meta["route_id"],
                    "origin": req.origin,
                    "destination": req.destination,
                    "origin_zone": meta["origin_zone"],
                    "destination_zone": meta["destination_zone"],
                    "hour": req.hour,
                    "day_of_week": req.day_of_week,
                    "is_weekend_or_holiday": is_wh,
                    "straight_line_km": meta["straight_line_km"],
                    "road_distance_km": meta["road_distance_km"],
                    "lanes": meta["lanes"],
                    "road_capacity_vph": cap,
                    "free_flow_speed_kmph": meta["free_flow_speed_kmph"],
                    "free_flow_time_min": meta["free_flow_time_min"],
                    "traffic_volume_vph": vol,
                    "volume_capacity_ratio": vcr,
                    "weather": req.weather,
                    "rainfall_mm": req.rainfall_mm,
                    "roadwork": req.roadwork,
                    "incident_count": req.incident_count,
                }
            ]
        )

        X_row = transform_features(row_df, self.hist_stats)
        return X_row, meta, vol, vol_source, vcr, warnings

    def _build_alert(
        self, congestion: str, origin: str, destination: str, hour: int, day_of_week: str
    ) -> AlertInfo:
        corridor = f"{origin} → {destination}"
        pred_time = f"{day_of_week} at {hour:02d}:00"
        if congestion == "Severe":
            return AlertInfo(
                severity="critical",
                title="High-Priority Congestion Alert",
                road_or_junction=corridor,
                congestion_category="Severe",
                prediction_time=pred_time,
                suggested_action="Avoid this corridor if possible; use Dijkstra Route Recommendation to find an alternative path or delay travel.",
            )
        if congestion == "High":
            return AlertInfo(
                severity="warning",
                title="Traffic Congestion Warning",
                road_or_junction=corridor,
                congestion_category="High",
                prediction_time=pred_time,
                suggested_action="Expect significant delays; allow 30–50% extra travel buffer or consider alternate junctions.",
            )
        if congestion == "Moderate":
            return AlertInfo(
                severity="caution",
                title="Moderate Traffic Caution",
                road_or_junction=corridor,
                congestion_category="Moderate",
                prediction_time=pred_time,
                suggested_action="Steady but slowed flow expected; monitor for weather or incident updates.",
            )
        return AlertInfo(
            severity="normal",
            title="Normal Traffic Conditions",
            road_or_junction=corridor,
            congestion_category="Low",
            prediction_time=pred_time,
            suggested_action="Clear flow predicted; route is operating near free-flow speed.",
        )

    def predict_congestion(
        self, req: PredictionRequest, data_svc: DataService
    ) -> CongestionPredictionResponse:
        X_row, meta, vol, vol_source, vcr, warnings = self._build_feature_row(req, data_svc)

        probs = self.xgb_clf.predict_proba(X_row)[0]
        pred_idx = int(probs.argmax())
        pred_label = CONGESTION_ORDER[pred_idx]

        pred_speed = max(3.0, float(self.xgb_reg_speed.predict(X_row)[0]))
        pred_time = max(float(meta["free_flow_time_min"]), float(self.xgb_reg_time.predict(X_row)[0]))
        pred_delay = max(0.0, pred_time - float(meta["free_flow_time_min"]))

        shap_exp = explain_single_prediction(self.shap_explainer, X_row, pred_idx, top_k=8)
        alert = self._build_alert(pred_label, req.origin, req.destination, req.hour, req.day_of_week)

        return CongestionPredictionResponse(
            route_id=meta["route_id"],
            origin=req.origin,
            destination=req.destination,
            origin_zone=meta["origin_zone"],
            destination_zone=meta["destination_zone"],
            road_distance_km=float(meta["road_distance_km"]),
            free_flow_speed_kmph=float(meta["free_flow_speed_kmph"]),
            free_flow_time_min=float(meta["free_flow_time_min"]),
            volume_used_vph=round(vol, 1),
            volume_source=vol_source,  # type: ignore[arg-type]
            volume_capacity_ratio=round(vcr, 3),
            predicted_congestion=pred_label,  # type: ignore[arg-type]
            probabilities={
                label: round(float(probs[i]), 4) for i, label in enumerate(CONGESTION_ORDER)
            },
            estimated_avg_speed_kmph=round(pred_speed, 2),
            estimated_travel_time_min=round(pred_time, 2),
            estimated_delay_min=round(pred_delay, 2),
            shap_explanation=shap_exp,
            alert=alert,
            warnings=warnings,
        )

    def predict_speed(self, req: PredictionRequest, data_svc: DataService) -> dict[str, Any]:
        X_row, meta, *_ = self._build_feature_row(req, data_svc)
        pred_speed = max(3.0, float(self.xgb_reg_speed.predict(X_row)[0]))
        ff_speed = float(meta["free_flow_speed_kmph"])
        reduction = max(0.0, (ff_speed - pred_speed) / ff_speed * 100.0) if ff_speed > 0 else 0.0
        return {
            "origin": req.origin,
            "destination": req.destination,
            "estimated_avg_speed_kmph": round(pred_speed, 2),
            "free_flow_speed_kmph": round(ff_speed, 2),
            "speed_reduction_pct": round(reduction, 2),
        }

    def predict_travel_time(self, req: PredictionRequest, data_svc: DataService) -> dict[str, Any]:
        X_row, meta, *_ = self._build_feature_row(req, data_svc)
        ff_time = float(meta["free_flow_time_min"])
        pred_time = max(ff_time, float(self.xgb_reg_time.predict(X_row)[0]))
        return {
            "origin": req.origin,
            "destination": req.destination,
            "estimated_travel_time_min": round(pred_time, 2),
            "free_flow_time_min": round(ff_time, 2),
            "estimated_delay_min": round(max(0.0, pred_time - ff_time), 2),
        }


ml_service = MLService()
