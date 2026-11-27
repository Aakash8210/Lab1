import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  Clock,
  Gauge,
  Info,
  ShieldAlert,
  Zap,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../services/api";
import { useTheme } from "../context/ThemeContext";
import { CongestionBadge, CONGESTION_COLORS } from "../components/CongestionBadge";
import { ChartCard } from "../components/ChartCard";
import { ErrorState, LoadingState } from "../components/StateViews";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const WEATHERS = ["Clear", "Overcast", "Windy", "Rain", "Fog"];

export function PredictionPage({ onNotify }) {
  const { isDark } = useTheme();
  const [locations, setLocations] = useState([]);
  const [form, setForm] = useState({
    origin: "Silk Board",
    destination: "Indiranagar",
    hour: 19,
    day_of_week: "Wednesday",
    weather: "Rain",
    rainfall_mm: 8.0,
    roadwork: "No",
    incident_count: 1,
    traffic_volume_vph: "",
  });
  const [routeMeta, setRouteMeta] = useState(null);
  const [result, setResult] = useState(null);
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

  useEffect(() => {
    if (form.origin && form.destination && form.origin !== form.destination) {
      api
        .getRouteMeta(form.origin, form.destination)
        .then(setRouteMeta)
        .catch(() => setRouteMeta(null));
    } else {
      setRouteMeta(null);
    }
  }, [form.origin, form.destination]);

  const handlePredict = async (e) => {
    e.preventDefault();
    if (form.origin === form.destination) {
      setError("Origin and destination must be different junctions.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const payload = {
        ...form,
        hour: Number(form.hour),
        rainfall_mm: Number(form.rainfall_mm),
        incident_count: Number(form.incident_count),
        traffic_volume_vph:
          form.traffic_volume_vph === "" ? null : Number(form.traffic_volume_vph),
      };
      const res = await api.predictCongestion(payload);
      setResult(res);

      try {
        const prev = JSON.parse(localStorage.getItem("blr_recent_predictions") || "[]");
        const entry = {
          origin: res.origin,
          destination: res.destination,
          day_of_week: form.day_of_week,
          hour: Number(form.hour),
          predicted_congestion: res.predicted_congestion,
          estimated_avg_speed_kmph: res.estimated_avg_speed_kmph,
          estimated_travel_time_min: res.estimated_travel_time_min,
        };
        localStorage.setItem(
          "blr_recent_predictions",
          JSON.stringify([entry, ...(Array.isArray(prev) ? prev : [])].slice(0, 6))
        );
      } catch {}

      onNotify?.(`Predicted ${res.predicted_congestion} congestion for ${res.origin} → ${res.destination}`);
    } catch (err) {
      setError(err.message);
      onNotify?.(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  if (initLoading) return <LoadingState message="Loading Bengaluru corridor topology..." />;

  const probData = result
    ? Object.entries(result.probabilities).map(([level, p]) => ({
        level,
        probability: Number((p * 100).toFixed(1)),
      }))
    : [];

  const shapData = result?.shap_explanation?.top_contributions || [];

  const severityBannerStyles = {
    Low: "border-emerald-500/20 bg-emerald-500/5 text-emerald-900 dark:text-emerald-300",
    Moderate: "border-amber-500/20 bg-amber-500/5 text-amber-900 dark:text-amber-300",
    High: "border-orange-500/20 bg-orange-500/5 text-orange-900 dark:text-orange-300",
    Severe: "border-rose-500/20 bg-rose-500/5 text-rose-900 dark:text-rose-300",
  };

  const gridStroke = isDark ? "rgba(238, 240, 245, 0.06)" : "rgba(17, 24, 39, 0.06)";
  const axisColor = isDark ? "#7A8296" : "#6B7487";

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Input Form */}
        <form
          onSubmit={handlePredict}
          className="space-y-4 rounded-xl border border-slate-200/80 dark:border-white/8 bg-white dark:bg-[#11141C] p-5 shadow-2xs lg:col-span-5"
        >
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/6 pb-3">
            <div className="flex items-center gap-2">
              <BrainCircuit className="h-4 w-4 text-[#2563EB] dark:text-[#3B82F6]" />
              <h2 className="text-[14px] font-medium text-slate-900 dark:text-[#EEF0F5]">
                Corridor simulation parameters
              </h2>
            </div>
            <span className="rounded bg-slate-100 dark:bg-[#1A1E28] border border-slate-200/80 dark:border-white/8 px-1.5 py-0.5 text-[11px] font-mono text-slate-600 dark:text-[#A3A9B8]">
              XGBoost v1.0
            </span>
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

          {routeMeta && (
            <div className="rounded-lg border border-slate-100 dark:border-white/6 bg-slate-50/50 dark:bg-[#1A1E28]/40 p-3 text-[11px] font-mono text-slate-500 dark:text-[#7A8296] space-y-1">
              <div className="flex items-center justify-between text-slate-800 dark:text-[#EEF0F5] font-medium">
                <span>Direct corridor {routeMeta.route_id}</span>
                <span>{routeMeta.road_distance_km} km · {routeMeta.lanes} lanes</span>
              </div>
              <div className="flex justify-between">
                <span>Capacity: {routeMeta.road_capacity_vph} vph</span>
                <span>Free-flow: {routeMeta.free_flow_speed_kmph} km/h</span>
              </div>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-[#A3A9B8] mb-1">
                Day of week
              </label>
              <select
                value={form.day_of_week}
                onChange={(e) => setForm((f) => ({ ...f, day_of_week: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#1A1E28] px-3 py-1.5 text-[12px] text-slate-900 dark:text-[#EEF0F5] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              >
                {DAYS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-[#A3A9B8] mb-1">
                Hour of day (0–23)
              </label>
              <input
                type="number"
                min={0}
                max={23}
                value={form.hour}
                onChange={(e) => setForm((f) => ({ ...f, hour: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#1A1E28] px-3 py-1.5 text-[12px] text-slate-900 dark:text-[#EEF0F5] focus:outline-none focus:ring-1 focus:ring-[#2563EB] font-mono"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-[#A3A9B8] mb-1">
                Weather
              </label>
              <select
                value={form.weather}
                onChange={(e) => setForm((f) => ({ ...f, weather: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#1A1E28] px-3 py-1.5 text-[12px] text-slate-900 dark:text-[#EEF0F5] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              >
                {WEATHERS.map((w) => (
                  <option key={w} value={w}>{w}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-[#A3A9B8] mb-1">
                Rainfall (mm)
              </label>
              <input
                type="number"
                step="0.5"
                min={0}
                max={200}
                value={form.rainfall_mm}
                onChange={(e) => setForm((f) => ({ ...f, rainfall_mm: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#1A1E28] px-3 py-1.5 text-[12px] text-slate-900 dark:text-[#EEF0F5] focus:outline-none focus:ring-1 focus:ring-[#2563EB] font-mono"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-[#A3A9B8] mb-1">
                Roadwork
              </label>
              <select
                value={form.roadwork}
                onChange={(e) => setForm((f) => ({ ...f, roadwork: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#1A1E28] px-3 py-1.5 text-[12px] text-slate-900 dark:text-[#EEF0F5] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              >
                <option value="No">No</option>
                <option value="Yes">Yes</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-[#A3A9B8] mb-1">
                Incidents
              </label>
              <input
                type="number"
                min={0}
                max={20}
                value={form.incident_count}
                onChange={(e) => setForm((f) => ({ ...f, incident_count: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#1A1E28] px-3 py-1.5 text-[12px] text-slate-900 dark:text-[#EEF0F5] focus:outline-none focus:ring-1 focus:ring-[#2563EB] font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-[#A3A9B8] mb-1">
                Volume (vph)
              </label>
              <input
                type="number"
                min={0}
                max={15000}
                placeholder="Auto"
                value={form.traffic_volume_vph}
                onChange={(e) => setForm((f) => ({ ...f, traffic_volume_vph: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#1A1E28] px-3 py-1.5 text-[12px] text-slate-900 dark:text-[#EEF0F5] focus:outline-none focus:ring-1 focus:ring-[#2563EB] font-mono"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#2563EB] px-4 py-2 text-[13px] font-medium text-white hover:bg-blue-600 disabled:opacity-60 transition-colors"
          >
            {loading ? "Computing prediction & SHAP attributions..." : "Predict corridor traffic"}
          </button>

          {error && <ErrorState message={error} />}
        </form>

        {/* Right: Results View */}
        <div className="space-y-5 lg:col-span-7">
          {!result && !loading && (
            <div className="flex min-h-[380px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141C] p-8 text-center">
              <BrainCircuit className="h-8 w-8 text-slate-300 dark:text-[#7A8296]" />
              <h3 className="mt-2 text-[14px] font-medium text-slate-900 dark:text-[#EEF0F5]">
                Ready for corridor prediction
              </h3>
              <p className="mt-1 max-w-sm text-[12px] text-slate-500 dark:text-[#7A8296]">
                Configure origin, destination and weather parameters on the left to estimate congestion category, speed, travel time, and SHAP feature attribution.
              </p>
            </div>
          )}

          {loading && <LoadingState message="Running XGBoost model and evaluating SHAP attributions..." />}

          {result && !loading && (
            <>
              {/* Severity Banner */}
              <div
                className={`rounded-xl border p-4 transition-colors ${
                  severityBannerStyles[result.predicted_congestion] || severityBannerStyles.Moderate
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-medium opacity-80">Predicted congestion</span>
                    <div className="mt-1 flex items-center gap-2.5">
                      <CongestionBadge level={result.predicted_congestion} size="lg" />
                      <span className="text-[14px] font-medium">
                        {result.origin} → {result.destination}
                      </span>
                    </div>
                  </div>
                  <div className="text-right text-[11px] font-mono opacity-80">
                    <div>XGBoost classifier</div>
                    <div>{result.alert.prediction_time}</div>
                  </div>
                </div>

                <div className="mt-3 flex items-start gap-2 rounded-lg bg-white/70 dark:bg-[#11141C]/80 border border-current/10 p-2.5 text-[12px]">
                  {result.alert.severity === "normal" ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                  )}
                  <div>
                    <span className="font-medium">{result.alert.title}: </span>
                    <span>{result.alert.suggested_action}</span>
                  </div>
                </div>
              </div>

              {/* Metrics Grid */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200/80 dark:border-white/8 bg-white dark:bg-[#11141C] p-4">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-[#7A8296]">
                    <Gauge className="h-3.5 w-3.5 text-slate-400 dark:text-[#7A8296]" />
                    <span>Estimated speed</span>
                  </div>
                  <div className="mt-1 text-[22px] font-medium text-slate-900 dark:text-[#EEF0F5] font-mono tabular-nums">
                    {result.estimated_avg_speed_kmph} km/h
                  </div>
                  <div className="text-[11px] text-slate-400 dark:text-[#7A8296] font-mono">
                    Free-flow: {result.free_flow_speed_kmph} km/h
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200/80 dark:border-white/8 bg-white dark:bg-[#11141C] p-4">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-[#7A8296]">
                    <Clock className="h-3.5 w-3.5 text-slate-400 dark:text-[#7A8296]" />
                    <span>Estimated travel time</span>
                  </div>
                  <div className="mt-1 text-[22px] font-medium text-slate-900 dark:text-[#EEF0F5] font-mono tabular-nums">
                    {result.estimated_travel_time_min} min
                  </div>
                  <div className="text-[11px] text-slate-400 dark:text-[#7A8296] font-mono">
                    Delay: +{result.estimated_delay_min} min
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200/80 dark:border-white/8 bg-white dark:bg-[#11141C] p-4">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-[#7A8296]">
                    <Zap className="h-3.5 w-3.5 text-slate-400 dark:text-[#7A8296]" />
                    <span>Volume / Capacity</span>
                  </div>
                  <div className="mt-1 text-[22px] font-medium text-slate-900 dark:text-[#EEF0F5] font-mono tabular-nums">
                    {result.volume_capacity_ratio}
                  </div>
                  <div className="text-[11px] text-slate-400 dark:text-[#7A8296] font-mono truncate">
                    {result.volume_used_vph} vph ({result.volume_source === "user_provided" ? "user" : "historical"})
                  </div>
                </div>
              </div>

              {result.warnings?.length > 0 && (
                <div className="rounded-lg border border-amber-500/20 bg-amber-500/10 p-3 text-[12px] text-amber-800 dark:text-amber-200 space-y-1">
                  {result.warnings.map((w, i) => (
                    <div key={i} className="flex items-center gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                      <span>{w}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Class Probability Breakdown */}
              <ChartCard title="Prediction confidence distribution" subtitle="Model output probability across 4 congestion levels">
                <div className="h-32">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={probData} layout="vertical" margin={{ left: 16 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                      <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: axisColor }} stroke={gridStroke} />
                      <YAxis dataKey="level" type="category" width={75} tick={{ fontSize: 11, fill: axisColor }} stroke={gridStroke} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: isDark ? "#11141C" : "#FFFFFF",
                          borderColor: isDark ? "rgba(238,240,245,0.08)" : "rgba(17,24,39,0.08)",
                          borderRadius: 8,
                          fontSize: 12,
                        }}
                      />
                      <Bar dataKey="probability" name="Probability (%)" radius={[0, 3, 3, 0]}>
                        {probData.map((entry) => (
                          <Cell
                            key={entry.level}
                            fill={CONGESTION_COLORS[entry.level]?.hex || "#7A8296"}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </ChartCard>

              {/* SHAP Feature Attributions */}
              <ChartCard
                title="Prediction feature attribution (SHAP)"
                subtitle="Relative contribution of features toward predicted congestion"
              >
                <p className="rounded-lg border border-slate-100 dark:border-white/6 bg-slate-50/70 dark:bg-[#1A1E28]/50 p-3 text-[12px] leading-relaxed text-slate-700 dark:text-[#A3A9B8]">
                  {result.shap_explanation.summary}
                </p>
                <div className="mt-4 h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={shapData} layout="vertical" margin={{ left: 35 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                      <XAxis type="number" tick={{ fontSize: 11, fill: axisColor }} stroke={gridStroke} />
                      <YAxis
                        dataKey="display_name"
                        type="category"
                        width={140}
                        tick={{ fontSize: 10, fill: axisColor }}
                        stroke={gridStroke}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: isDark ? "#11141C" : "#FFFFFF",
                          borderColor: isDark ? "rgba(238,240,245,0.08)" : "rgba(17,24,39,0.08)",
                          borderRadius: 8,
                          fontSize: 12,
                        }}
                      />
                      <Bar dataKey="shap_value" name="SHAP value">
                        {shapData.map((entry) => (
                          <Cell
                            key={entry.feature}
                            fill={entry.shap_value >= 0 ? "#EF4444" : "#10B981"}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </ChartCard>

              {/* Model Note */}
              <div className="flex items-start gap-2 rounded-lg border border-slate-200/80 dark:border-white/8 bg-slate-50/50 dark:bg-[#1A1E28]/40 px-3.5 py-2.5 text-[11px] text-slate-500 dark:text-[#7A8296]">
                <Info className="h-4 w-4 shrink-0 mt-0.5 text-slate-400 dark:text-[#7A8296]" />
                <span>
                  Predictions are machine learning inferences derived from user parameters and historical corridor metrics, not live physical road sensors.
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
