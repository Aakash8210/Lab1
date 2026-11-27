"""Traffic locations, route metadata, and historical records endpoints."""

from typing import Optional
from fastapi import APIRouter, HTTPException, Query
from app.services.data_service import data_service

router = APIRouter(tags=["Traffic Data"])


@router.get("/api/traffic/locations")
def get_traffic_locations(
    hour: Optional[int] = Query(None, ge=0, le=23),
    date: Optional[str] = Query(None),
    congestion_level: Optional[str] = Query(None),
):
    return data_service.get_locations_map_data(
        hour=hour, date=date, congestion_level=congestion_level
    )


@router.get("/api/traffic/route-meta")
def get_route_metadata(origin: str = Query(...), destination: str = Query(...)):
    meta = data_service.route_meta.get((origin, destination))
    if not meta:
        raise HTTPException(
            status_code=404,
            detail=f"Route '{origin}' -> '{destination}' not found in dataset.",
        )
    return meta


@router.get("/api/traffic/history")
def get_traffic_history(
    origin: Optional[str] = Query(None),
    destination: Optional[str] = Query(None),
    limit: int = Query(100, ge=1, le=500),
):
    return {
        "data_freshness": "Historical Dataset (2026-01-05 to 2026-02-01)",
        "records": data_service.get_traffic_history(
            origin=origin, destination=destination, limit=limit
        ),
    }
