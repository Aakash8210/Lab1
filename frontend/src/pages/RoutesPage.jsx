import React, { useEffect, useState } from "react";
import { ArrowRight, Clock, Info, Navigation, Route } from "lucide-react";
import { CircleMarker, MapContainer, Polyline, Popup, TileLayer } from "react-leaflet";
import { api } from "../services/api";
import { useTheme } from "../context/ThemeContext";
import { CongestionBadge } from "../components/CongestionBadge";
import { ErrorState, LoadingState } from "../components/StateViews";

const WEATHERS = ["Clear", "Overcast", "Windy", "Rain", "Fog"];

export function RoutesPage({ onNotify }) {
  const { isDark } = useTheme();
  const [locations, setLocations] = useState([]);
  const [form, setForm] = useState({
    origin: "Silk Board",
    destination: "Whitefield",
    optimize_for: "fastest",
    hour: 19,
    weather: "Rain",
  });
  const [fastestRes, setFastestRes] = useState(null);
  const [shortestRes, setShortestRes] = useState(null);
  const [loading, setLoading] = useState(false);
  const [initLoading, setInitLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .getLocations({})
      .then((res) => setLocations((res.locations || []).map((l) => l.location).sort()))
      .catch((err) => setError(err.message))
      .finally(() => setInitLoading(false));
  }, []);

  const handleRecommend = async (e) => {
    e.preventDefault();
    if (form.origin === form.destination) {
      setError("Origin and destination must be different junctions.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [fast, short] = await Promise.all([
        api.recommendRoutes({ ...form, optimize_for: "fastest", hour: Number(form.hour) }),
        api.recommendRoutes({ ...form, optimize_for: "shortest", hour: Number(form.hour) }),
      ]);
      setFastestRes(fast);
      setShortestRes(short);
      onNotify?.(`Calculated Dijkstra routes from ${form.origin} to ${form.destination}`);
    } catch (err) {
      setError(err.message);
      onNotify?.(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  if (initLoading) return <LoadingState message="Loading 60-node Bengaluru network topology..." />;

  const activeResult = form.optimize_for === "shortest" ? shortestRes : fastestRes;

  const renderPolyline = (route, color, dashArray) => {
    if (!route?.segments?.length) return null;
    const positions = [
      route.segments[0].origin_coords,
      ...route.segments.map((s) => s.destination_coords),
    ];
    return <Polyline positions={positions} pathOptions={{ color, weight: 4.5, opacity: 0.9, dashArray }} />;
  };

  const renderRouteCard = (title, route, badgeClass) => {
    if (!route) return null;
    const congestedHops = route.segments.filter((s) =>
      ["High", "Severe"].includes(s.congestion_level)
    );
    return (
      <div className="rounded-xl border border-slate-200/80 dark:border-white/8 bg-white dark:bg-[#11141C] p-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-white/6 pb-2.5">
          <span className={`rounded px-2 py-0.5 text-[11px] font-mono border ${badgeClass}`}>
            {title}
          </span>
          <div className="flex items-center gap-3 text-[12px] font-mono text-slate-800 dark:text-[#EEF0F5]">
            <span className="inline-flex items-center gap-1">
              <Route className="h-3.5 w-3.5 text-slate-400 dark:text-[#7A8296]" />
              <span>{route.total_distance_km} km</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-slate-400 dark:text-[#7A8296]" />
              <span className="font-medium text-[#2563EB] dark:text-[#3B82F6]">{route.estimated_travel_time_min} min</span>
            </span>
          </div>
        </div>

        {/* Path hops */}
        <div className="mt-3 flex flex-wrap items-center gap-1 text-[12px]">
          {route.path.map((node, idx) => (
            <React.Fragment key={`${node}-${idx}`}>
              <span className="rounded bg-slate-50 dark:bg-[#1A1E28] border border-slate-200/70 dark:border-white/8 px-1.5 py-0.5 font-mono text-[11px] text-slate-700 dark:text-[#A3A9B8]">
                {node}
              </span>
              {idx < route.path.length - 1 && (
                <ArrowRight className="h-3 w-3 text-slate-400 dark:text-[#7A8296]" />
              )}
            </React.Fragment>
          ))}
        </div>

        {congestedHops.length > 0 && (
          <div className="mt-2 text-[11px] font-mono text-amber-700 dark:text-amber-400">
            Bottlenecks: {congestedHops.map((s) => `${s.origin} → ${s.destination}`).join(", ")}
          </div>
        )}

        {/* Segment breakdown */}
        <div className="mt-3 space-y-1.5 max-h-48 overflow-y-auto">
          {route.segments.map((seg) => (
            <div
              key={seg.route_id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 dark:border-white/6 bg-slate-50/50 dark:bg-[#1A1E28]/40 px-2.5 py-1.5 text-[11px]"
            >
              <span className="font-medium text-slate-800 dark:text-[#EEF0F5]">
                {seg.origin} → {seg.destination}
              </span>
              <div className="flex items-center gap-2.5 font-mono text-slate-500 dark:text-[#7A8296]">
                <span>{seg.road_distance_km} km</span>
                <span>{seg.estimated_travel_time_min} min</span>
                <CongestionBadge level={seg.congestion_level} />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-2 rounded-lg border border-slate-200/80 dark:border-white/8 bg-white dark:bg-[#11141C] px-3.5 py-2.5 text-[12px] text-slate-500 dark:text-[#7A8296]">
        <Info className="h-4 w-4 shrink-0 mt-0.5 text-slate-400 dark:text-[#7A8296]" />
        <span>
          <strong className="text-slate-800 dark:text-[#EEF0F5]">Dijkstra shortest-path algorithm:</strong> Resolves optimal and alternative routes across 60 junctions and 3,540 corridor segments using distance and predicted travel times.
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Route form & Route cards */}
        <div className="space-y-5 lg:col-span-5">
          <form
            onSubmit={handleRecommend}
            className="space-y-4 rounded-xl border border-slate-200/80 dark:border-white/8 bg-white dark:bg-[#11141C] p-5 shadow-2xs"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 dark:border-white/6 pb-3">
              <Navigation className="h-4 w-4 text-[#2563EB] dark:text-[#3B82F6]" />
              <h2 className="text-[14px] font-medium text-slate-900 dark:text-[#EEF0F5]">
                Route parameters
              </h2>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-[#A3A9B8] mb-1">
                  Origin junction
                </label>
                <select
                  value={form.origin}
                  onChange={(e) => setForm((f) => ({ ...f, origin: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#1A1E28] px-3 py-1.5 text-[12px] text-slate-900 dark:text-[#EEF0F5] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
                >
                  {locations.map((loc) => (
                    <option key={loc} value={loc}>{loc}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-[#A3A9B8] mb-1">
                  Destination junction
                </label>
                <select
                  value={form.destination}
                  onChange={(e) => setForm((f) => ({ ...f, destination: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#1A1E28] px-3 py-1.5 text-[12px] text-slate-900 dark:text-[#EEF0F5] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
                >
                  {locations.map((loc) => (
                    <option key={loc} value={loc}>{loc}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-[#A3A9B8] mb-1">
                  Objective
                </label>
                <select
                  value={form.optimize_for}
                  onChange={(e) => setForm((f) => ({ ...f, optimize_for: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#1A1E28] px-2.5 py-1.5 text-[12px] text-slate-900 dark:text-[#EEF0F5] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
                >
                  <option value="fastest">Lowest time</option>
                  <option value="shortest">Shortest distance</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-[#A3A9B8] mb-1">
                  Hour
                </label>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={form.hour}
                  onChange={(e) => setForm((f) => ({ ...f, hour: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#1A1E28] px-2.5 py-1.5 text-[12px] text-slate-900 dark:text-[#EEF0F5] focus:outline-none focus:ring-1 focus:ring-[#2563EB] font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-[#A3A9B8] mb-1">
                  Weather
                </label>
                <select
                  value={form.weather}
                  onChange={(e) => setForm((f) => ({ ...f, weather: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#1A1E28] px-2.5 py-1.5 text-[12px] text-slate-900 dark:text-[#EEF0F5] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
                >
                  {WEATHERS.map((w) => (
                    <option key={w} value={w}>{w}</option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[#2563EB] px-4 py-2 text-[13px] font-medium text-white hover:bg-blue-600 disabled:opacity-60 transition-colors"
            >
              {loading ? "Calculating Dijkstra shortest path..." : "Compute optimal routes"}
            </button>

            {error && <ErrorState message={error} />}
          </form>

          {/* Results: Primary and Alternative Cards */}
          {activeResult && !loading && (
            <div className="space-y-4">
              {renderRouteCard(
                "Primary path",
                activeResult.primary_route,
                "border-[#2563EB]/30 bg-[#2563EB]/10 text-[#2563EB] dark:text-[#3B82F6]"
              )}

              {activeResult.alternative_route ? (
                renderRouteCard(
                  "Alternative path",
                  activeResult.alternative_route,
                  "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                )
              ) : (
                <div className="rounded-xl border border-slate-200/80 dark:border-white/8 bg-white dark:bg-[#11141C] p-4 text-[12px] text-slate-500 dark:text-[#7A8296]">
                  No distinct alternative path available for this origin-destination pair.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Map View */}
        <div className="lg:col-span-7">
          <div className="h-[560px] overflow-hidden rounded-xl border border-slate-200/80 dark:border-white/8 bg-white dark:bg-[#11141C]">
            <MapContainer
              center={[12.9716, 77.5946]}
              zoom={12}
              scrollWheelZoom={true}
              style={{ height: "100%", width: "100%" }}
            >
              <TileLayer
                attribution='&copy; OpenStreetMap contributors'
                url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              {activeResult?.primary_route &&
                renderPolyline(activeResult.primary_route, "#2563EB")}

              {activeResult?.alternative_route &&
                renderPolyline(activeResult.alternative_route, "#F59E0B", "6 6")}

              {/* Node Markers */}
              {activeResult?.primary_route?.segments?.map((seg) => (
                <React.Fragment key={seg.origin}>
                  <CircleMarker
                    center={seg.origin_coords}
                    radius={5}
                    pathOptions={{
                      color: isDark ? "#07080D" : "#FFFFFF",
                      fillColor: "#2563EB",
                      fillOpacity: 1,
                      weight: 1.5,
                    }}
                  >
                    <Popup>
                      <div className="text-[12px] font-medium">{seg.origin}</div>
                    </Popup>
                  </CircleMarker>
                </React.Fragment>
              ))}

              {activeResult?.primary_route?.segments?.slice(-1).map((seg) => (
                <CircleMarker
                  key={seg.destination}
                  center={seg.destination_coords}
                  radius={6.5}
                  pathOptions={{
                    color: isDark ? "#07080D" : "#FFFFFF",
                    fillColor: "#10B981",
                    fillOpacity: 1,
                    weight: 2,
                  }}
                >
                  <Popup>
                    <div className="text-[12px] font-medium">Destination: {seg.destination}</div>
                  </Popup>
                </CircleMarker>
              ))}
            </MapContainer>
          </div>

          <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500 dark:text-[#7A8296]">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5">
                <span className="h-1 w-4 rounded-full bg-[#2563EB]" />
                <span>Primary path</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-1 w-4 border-b-2 border-dashed border-[#F59E0B]" />
                <span>Alternative path</span>
              </span>
            </div>
            <span className="font-mono">OpenStreetMap tile layer</span>
          </div>
        </div>
      </div>
    </div>
  );
}
