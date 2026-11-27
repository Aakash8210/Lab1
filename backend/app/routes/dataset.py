"""Dataset explorer endpoints: preview, columns, statistics & quality report."""

from typing import Optional
from fastapi import APIRouter, Query
from app.services.data_service import data_service

router = APIRouter(tags=["Dataset Explorer"])


@router.get("/api/dataset/preview")
def get_dataset_preview(
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    origin: Optional[str] = Query(None),
    congestion_level: Optional[str] = Query(None),
    weather: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    sort_by: Optional[str] = Query(None),
    sort_dir: str = Query("asc"),
):
    return data_service.get_dataset_preview(
        page=page,
        page_size=page_size,
        origin=origin,
        congestion_level=congestion_level,
        weather=weather,
        search=search,
        sort_by=sort_by,
        sort_dir=sort_dir,
    )


@router.get("/api/dataset/columns")
def get_dataset_columns():
    return {"columns": data_service.get_dataset_columns()}


@router.get("/api/dataset/statistics")
def get_dataset_statistics():
    return data_service.quality_report
