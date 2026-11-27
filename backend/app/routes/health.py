"""Health check endpoint."""

from fastapi import APIRouter
from app.services.data_service import data_service
from app.services.ml_service import ml_service
from app.services.routing_service import routing_service

router = APIRouter(tags=["Health"])


@router.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "dataset_loaded": data_service.initialized,
        "dataset_rows": len(data_service.df) if data_service.initialized else 0,
        "models_loaded": ml_service.initialized,
        "routing_graph_ready": routing_service.initialized,
    }
