"""Traffic prediction endpoints (congestion, speed, travel time, and SHAP explainability)."""

from fastapi import APIRouter, HTTPException
from app.schemas.traffic import (
    CongestionPredictionResponse,
    PredictionRequest,
    SpeedPredictionResponse,
    TravelTimePredictionResponse,
)
from app.services.data_service import data_service
from app.services.ml_service import ml_service

router = APIRouter(tags=["Predictions"])


@router.post("/api/predict/congestion", response_model=CongestionPredictionResponse)
def predict_congestion(req: PredictionRequest):
    try:
        return ml_service.predict_congestion(req, data_service)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Prediction error: {e}")


@router.post("/api/predict/speed", response_model=SpeedPredictionResponse)
def predict_speed(req: PredictionRequest):
    try:
        return ml_service.predict_speed(req, data_service)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Prediction error: {e}")


@router.post("/api/predict/travel-time", response_model=TravelTimePredictionResponse)
def predict_travel_time(req: PredictionRequest):
    try:
        return ml_service.predict_travel_time(req, data_service)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Prediction error: {e}")
