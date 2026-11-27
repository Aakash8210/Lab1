"""
Route Recommendation Service using Dijkstra's Shortest-Path Algorithm.
Constructs a 60-node weighted directed graph from the Bengaluru traffic dataset.
"""

from __future__ import annotations

import heapq
from typing import Any, Optional

from app.services.bengaluru_coords import BENGALURU_COORDINATES
from app.services.data_service import DataService


class RoutingService:
    def __init__(self) -> None:
        self.adj: dict[str, list[dict[str, Any]]] = {}
        self.initialized = False

    def initialize(self, data_svc: DataService) -> None:
        if self.initialized:
            return
        df = data_svc.df
        # Aggregate historical edge metrics per (origin, destination, hour) and overall
        edge_overall = (
            df.groupby(["origin", "destination", "route_id"], as_index=False)
            .agg(
                road_distance_km=("road_distance_km", "first"),
                free_flow_time_min=("free_flow_time_min", "first"),
                avg_travel_time_min=("travel_time_min", "mean"),
                avg_speed_kmph=("avg_speed_kmph", "mean"),
                dominant_congestion=("congestion_level", lambda s: s.mode().iloc[0]),
            )
        )
        # Also compute hour-specific average travel time
        hr_tt = (
            df.groupby(["origin", "destination", "hour"])["travel_time_min"].mean().to_dict()
        )
        hr_cong = (
            df.groupby(["origin", "destination", "hour"])["congestion_level"]
            .agg(lambda s: s.mode().iloc[0])
            .to_dict()
        )

        self.adj = {}
        for r in edge_overall.to_dict(orient="records"):
            u = r["origin"]
            v = r["destination"]
            hourly_tt = {
                h: round(float(hr_tt.get((u, v, h), r["avg_travel_time_min"])), 2)
                for h in [7, 9, 13, 17, 19, 22]
            }
            hourly_cong = {
                h: str(hr_cong.get((u, v, h), r["dominant_congestion"]))
                for h in [7, 9, 13, 17, 19, 22]
            }
            self.adj.setdefault(u, []).append(
                {
                    "route_id": r["route_id"],
                    "origin": u,
                    "destination": v,
                    "road_distance_km": round(float(r["road_distance_km"]), 2),
                    "free_flow_time_min": round(float(r["free_flow_time_min"]), 2),
                    "avg_travel_time_min": round(float(r["avg_travel_time_min"]), 2),
                    "avg_speed_kmph": round(float(r["avg_speed_kmph"]), 2),
                    "dominant_congestion": r["dominant_congestion"],
                    "hourly_tt": hourly_tt,
                    "hourly_cong": hourly_cong,
                }
            )
        self.initialized = True

    def _nearest_dataset_hour(self, hour: int) -> int:
        dataset_hours = [7, 9, 13, 17, 19, 22]
        return min(dataset_hours, key=lambda h: abs(h - hour))

    def _dijkstra(
        self,
        origin: str,
        destination: str,
        optimize_for: str,
        hour: int,
        weather_factor: float,
        blocked_direct_edge: Optional[tuple[str, str]] = None,
    ) -> Optional[dict[str, Any]]:
        if origin not in self.adj:
            return None

        ds_hour = self._nearest_dataset_hour(hour)
        dist: dict[str, float] = {origin: 0.0}
        prev_edge: dict[str, dict[str, Any]] = {}
        pq: list[tuple[float, str]] = [(0.0, origin)]
        visited: set[str] = set()

        while pq:
            cost, u = heapq.heappop(pq)
            if u in visited:
                continue
            visited.add(u)
            if u == destination:
                break

            for edge in self.adj.get(u, []):
                v = edge["destination"]
                if blocked_direct_edge and (u, v) == blocked_direct_edge:
                    continue
                if optimize_for == "shortest":
                    w = edge["road_distance_km"]
                else:
                    w = edge["hourly_tt"].get(ds_hour, edge["avg_travel_time_min"]) * weather_factor

                new_cost = cost + w
                if new_cost < dist.get(v, float("inf")):
                    dist[v] = new_cost
                    prev_edge[v] = edge
                    heapq.heappush(pq, (new_cost, v))

        if destination not in prev_edge:
            return None

        segments: list[dict[str, Any]] = []
        curr = destination
        while curr != origin:
            e = prev_edge[curr]
            est_tt = round(e["hourly_tt"].get(ds_hour, e["avg_travel_time_min"]) * weather_factor, 2)
            cong = e["hourly_cong"].get(ds_hour, e["dominant_congestion"])
            u_lat, u_lon = BENGALURU_COORDINATES.get(e["origin"], (12.9716, 77.5946))
            v_lat, v_lon = BENGALURU_COORDINATES.get(e["destination"], (12.9716, 77.5946))
            segments.append(
                {
                    "route_id": e["route_id"],
                    "origin": e["origin"],
                    "destination": e["destination"],
                    "origin_coords": [u_lat, u_lon],
                    "destination_coords": [v_lat, v_lon],
                    "road_distance_km": e["road_distance_km"],
                    "estimated_travel_time_min": est_tt,
                    "congestion_level": cong,
                }
            )
            curr = e["origin"]

        segments.reverse()
        path_nodes = [origin] + [s["destination"] for s in segments]
        total_dist = round(sum(s["road_distance_km"] for s in segments), 2)
        total_time = round(sum(s["estimated_travel_time_min"] for s in segments), 2)

        return {
            "path": path_nodes,
            "total_distance_km": total_dist,
            "estimated_travel_time_min": total_time,
            "hops": len(segments),
            "segments": segments,
        }

    def recommend(
        self, origin: str, destination: str, optimize_for: str, hour: int, weather: str
    ) -> dict[str, Any]:
        if origin == destination:
            raise ValueError("Origin and destination must be different locations.")
        if origin not in self.adj or destination not in self.adj:
            raise ValueError("Invalid origin or destination location.")

        weather_factor = {"Clear": 1.0, "Overcast": 1.03, "Windy": 1.04, "Fog": 1.12, "Rain": 1.22}.get(
            weather, 1.0
        )

        primary = self._dijkstra(origin, destination, optimize_for, hour, weather_factor)
        if not primary:
            raise ValueError(f"No route found between {origin} and {destination}.")

        # Find an alternative via-junction route by excluding the primary direct edge (if 1-hop)
        # or the highest-cost segment of the primary route
        blocked = (
            (primary["segments"][0]["origin"], primary["segments"][0]["destination"])
            if primary["segments"]
            else None
        )
        alternative = self._dijkstra(
            origin, destination, optimize_for, hour, weather_factor, blocked_direct_edge=blocked
        )

        return {
            "origin": origin,
            "destination": destination,
            "optimize_for": optimize_for,
            "hour": hour,
            "weather": weather,
            "algorithm": "Dijkstra's Shortest-Path Algorithm (60-node, 3,540-edge Bengaluru road graph)",
            "primary_route": primary,
            "alternative_route": alternative,
        }


routing_service = RoutingService()
