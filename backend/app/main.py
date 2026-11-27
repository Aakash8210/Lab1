"""
FastAPI application entrypoint for Smart City Traffic Congestion Predictor — Bengaluru.
"""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routes import dashboard, dataset, health, models_info, predict, routes_nav, traffic
from app.services.data_service import data_service
from app.services.ml_service import ml_service
from app.services.routing_service import routing_service


@asynccontextmanager
async def lifespan(app: FastAPI):
    data_service.initialize()
    ml_service.initialize()
    routing_service.initialize(data_service)
    yield


app = FastAPI(
    title="Smart City Traffic Congestion Predictor — Bengaluru",
    description=(
        "From Reactive Traffic Monitoring to Predictive Intelligence. "
        "REST API powered by XGBoost, Random Forest, SHAP, and Dijkstra's algorithm."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(dashboard.router)
app.include_router(predict.router)
app.include_router(routes_nav.router)
app.include_router(models_info.router)
app.include_router(dataset.router)
app.include_router(traffic.router)
