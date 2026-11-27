"""Model performance & SHAP global feature importance endpoint."""

from fastapi import APIRouter, HTTPException
from app.services.data_service import data_service

router = APIRouter(tags=["Models"])


@router.get("/api/models/performance")
def get_model_performance():
    if not data_service.evaluation_report:
        raise HTTPException(status_code=404, detail="Model evaluation report not found.")
    return data_service.evaluation_report
