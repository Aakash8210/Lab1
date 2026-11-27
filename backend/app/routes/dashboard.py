"""Dashboard KPIs, analytics charts, and hotspot endpoints."""

from typing import Optional
from fastapi import APIRouter, Query
from app.services.data_service import data_service
from app.services.ml_service import ml_service

router = APIRouter(tags=["Dashboard & Analytics"])


@router.get("/api/dashboard/summary")
def get_dashboard_summary(
    date: Optional[str] = Query(None),
    hour: Optional[int] = Query(None, ge=0, le=23),
    origin: Optional[str] = Query(None),
    zone: Optional[str] = Query(None),
    congestion_level: Optional[str] = Query(None),
):
    return data_service.get_dashboard_summary(
        date=date,
        hour=hour,
        origin=origin,
        zone=zone,
        congestion_level=congestion_level,
        model_ready=ml_service.initialized,
    )


@router.get("/api/analytics/traffic")
def get_traffic_analytics(
    date: Optional[str] = Query(None),
    hour: Optional[int] = Query(None, ge=0, le=23),
    origin: Optional[str] = Query(None),
    zone: Optional[str] = Query(None),
    congestion_level: Optional[str] = Query(None),
):
    return data_service.get_traffic_analytics(
        date=date,
        hour=hour,
        origin=origin,
        zone=zone,
        congestion_level=congestion_level,
    )


@router.get("/api/analytics/hotspots")
def get_hotspots(limit: int = Query(20, ge=1, le=60)):
    return data_service.get_hotspots(limit=limit)
