"""Dijkstra route recommendation endpoint."""

from fastapi import APIRouter, HTTPException
from app.schemas.traffic import RouteRecommendRequest
from app.services.routing_service import routing_service

router = APIRouter(tags=["Route Recommendation"])


@router.post("/api/routes/recommend")
def recommend_routes(req: RouteRecommendRequest):
    try:
        return routing_service.recommend(
            origin=req.origin,
            destination=req.destination,
            optimize_for=req.optimize_for,
            hour=req.hour,
            weather=req.weather,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Routing error: {e}")
