import React, { useEffect, useState } from "react";
import {
  Activity,
  ArrowRight,
  BarChart3,
  BrainCircuit,
  Clock,
  Cpu,
  Database,
  Flame,
  Gauge,
  GitBranch,
  Layers,
  MapPin,
  Navigation,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CircleMarker, MapContainer, TileLayer } from "react-leaflet";
import { api } from "../services/api";
import { useTheme } from "../context/ThemeContext";
import { KpiCard } from "../components/KpiCard";
import { ChartCard } from "../components/ChartCard";
import { CongestionBadge, CONGESTION_COLORS } from "../components/CongestionBadge";
import { ErrorState, LoadingState } from "../components/StateViews";

const PIPELINE_STAGES = [
  { num: "01", title: "Traffic data", desc: "84,960 corridor records across 60 nodes", icon: Database },
  { num: "02", title: "Preprocessing", desc: "Outlier filtering & temporal train/test split", icon: Layers },
  { num: "03", title: "Feature engineering", desc: "37 temporal, capacity & road metrics", icon: Cpu },
  { num: "04", title: "XGBoost engine", desc: "Multi-class severity & speed regressors", icon: BrainCircuit },
  { num: "05", title: "SHAP explainability", desc: "TreeExplainer local feature attributions", icon: Activity },
  { num: "06", title: "Route solver", desc: "Dijkstra alternative corridor routing", icon: Navigation },
];

export function HomePage({ onNavigate, refreshKey }) {
  const { isDark } = useTheme();
  const [summary, setSummary] = useState(null);
  const [perf, setPerf] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [mapData, setMapData] = useState(null);
  const [recentHistory, setRecentHistory] = useState([]);
  const [recentPredictions, setRecentPredictions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    setError("");
    try {
      const saved = JSON.parse(localStorage.getItem("blr_recent_predictions") || "[]");
      setRecentPredictions(Array.isArray(saved) ? saved.slice(0, 4) : []);
    } catch {
      setRecentPredictions([]);
    }

    Promise.all([
      api.getDashboardSummary({}),
      api.getModelPerformance(),
      api.getTrafficAnalytics({}),
      api.getLocations({}),
      api.getTrafficHistory({ limit: 5 }),
    ])
      .then(([sumRes, perfRes, anaRes, locRes, histRes]) => {
        setSummary(sumRes);
        setPerf(perfRes);
        setAnalytics(anaRes);
        setMapData(locRes);
        setRecentHistory(histRes.records || []);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [refreshKey]);

  if (loading) return <LoadingState message="Loading Bengaluru traffic network telemetry..." />;
  if (error) return <ErrorState message={error} />;

  const xgbAcc = perf?.classification?.xgboost?.accuracy
    ? `${(perf.classification.xgboost.accuracy * 100).toFixed(2)}%`
    : "—";

  const gridStroke = isDark ? "rgba(238, 240, 245, 0.06)" : "rgba(17, 24, 39, 0.06)";
  const axisColor = isDark ? "#7A8296" : "#6B7487";

  return (
    <div className="space-y-6">
      {/* Civic Operational Header */}
      <section className="rounded-xl border border-slate-200/80 dark:border-white/8 bg-white dark:bg-[#11141C] p-5 shadow-2xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#10B981]" />
              <span className="text-[12px] font-mono text-slate-500 dark:text-[#A3A9B8]">
                Bengaluru urban traffic network · 60 monitored junctions
              </span>
            </div>
            <h2 className="text-[20px] font-medium tracking-tight text-slate-900 dark:text-[#EEF0F5]">
              Traffic Congestion Predictor &amp; Route Intelligence
            </h2>
            <p className="text-[13px] text-slate-500 dark:text-[#A3A9B8] max-w-2xl">
              Forecasting multi-class corridor congestion, average speeds, and travel delays from 84,960 road observations using XGBoost and Dijkstra shortest-path optimization.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={() => onNavigate("predict")}
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-3.5 py-2 text-[13px] font-medium text-white hover:bg-blue-600 transition-colors"
            >
              <BrainCircuit className="h-4 w-4" />
              Predict corridor
            </button>
            <button
              onClick={() => onNavigate("dashboard")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1A1E28] px-3.5 py-2 text-[13px] font-medium text-slate-700 dark:text-[#EEF0F5] hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
            >
              <BarChart3 className="h-4 w-4 text-slate-400 dark:text-[#7A8296]" />
              View analytics
            </button>
          </div>
        </div>
      </section>

      {/* KPI Cards Row */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard
          title="Observations"
          value={summary?.total_records?.toLocaleString()}
          subtitle="Jan 5 – Feb 1, 2026"
          icon={Database}
        />
        <KpiCard
          title="Monitored junctions"
          value={summary?.monitored_locations}
          subtitle="5 city sectors"
          icon={MapPin}
        />
        <KpiCard
          title="Road corridors"
          value={summary?.monitored_routes?.toLocaleString()}
          subtitle="Directed edges"
          icon={GitBranch}
        />
        <KpiCard
          title="Model accuracy"
          value={xgbAcc}
          subtitle="XGBoost holdout test"
          icon={Activity}
        />
        <KpiCard
          title="Average speed"
          value={summary?.avg_speed_kmph}
          unit="km/h"
          subtitle={`Mean delay: ${summary?.avg_delay_min} min`}
          icon={Gauge}
        />
      </section>

      {/* The Moment: Interactive Map (8 cols) + Top Hotspots (4 cols) */}
      <div className="grid gap-6 lg:grid-cols-12">
        <ChartCard
          title="Junction network map"
          subtitle="60 monitored nodes across Bengaluru with active severity"
          action={
            <button
              onClick={() => onNavigate("map")}
              className="text-[12px] font-medium text-[#2563EB] dark:text-[#3B82F6] hover:underline"
            >
              Full map →
            </button>
          }
          className="lg:col-span-8"
        >
          <div className="h-80 overflow-hidden rounded-lg border border-slate-200/80 dark:border-white/8">
            <MapContainer
              center={[12.9716, 77.5946]}
              zoom={11}
              scrollWheelZoom={false}
              style={{ height: "100%", width: "100%" }}
            >
              <TileLayer
                attribution='&copy; OpenStreetMap contributors'
                url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {(mapData?.locations || []).map((loc) => (
                <CircleMarker
                  key={loc.location}
                  center={[loc.latitude, loc.longitude]}
                  radius={5.5}
                  pathOptions={{
                    color: isDark ? "#07080D" : "#FFFFFF",
                    weight: 1.5,
                    fillColor: CONGESTION_COLORS[loc.dominant_congestion]?.hex || "#2563EB",
                    fillOpacity: 0.95,
                  }}
                />
              ))}
            </MapContainer>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between text-[11px] text-slate-500 dark:text-[#7A8296]">
            <span>Showing dominant congestion class across all observations</span>
            <div className="flex items-center gap-3">
              {Object.entries(CONGESTION_COLORS).map(([lvl, col]) => (
                <span key={lvl} className="flex items-center gap-1.5">
                  <span className={`h-2 w-2 rounded-full ${col.dot}`} />
                  <span>{lvl}</span>
                </span>
              ))}
            </div>
          </div>
        </ChartCard>

        <ChartCard
          title="Top congested junctions"
          subtitle="Ranked by severity score"
          action={
            <button
              onClick={() => onNavigate("hotspots")}
              className="text-[12px] font-medium text-[#2563EB] dark:text-[#3B82F6] hover:underline"
            >
              All 60 →
            </button>
          }
          className="lg:col-span-4"
        >
          <div className="space-y-2">
            {(analytics?.top_congested_locations || []).slice(0, 6).map((h) => (
              <div
                key={h.location}
                className="flex items-center justify-between rounded-lg border border-slate-100 dark:border-white/6 bg-slate-50/60 dark:bg-[#1A1E28]/50 px-3 py-2 text-[12px]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-slate-200 dark:bg-[#11141C] font-mono text-[11px] text-slate-700 dark:text-[#A3A9B8]">
                    {h.rank}
                  </span>
                  <div className="truncate">
                    <div className="font-medium text-slate-800 dark:text-[#EEF0F5] truncate">{h.location}</div>
                    <div className="text-[11px] text-slate-500 dark:text-[#7A8296] font-mono">
                      {h.zone} · {h.avg_speed_kmph} km/h
                    </div>
                  </div>
                </div>
                <span className="font-mono text-[12px] font-medium text-[#EF4444] tabular-nums">
                  {h.severity_score}
                </span>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>

      {/* Analytics Overview: Hourly Volume + Severity Distribution */}
      <div className="grid gap-6 lg:grid-cols-12">
        <ChartCard
          title="24-hour traffic volume cycle"
          subtitle="Mean vehicle volume (vph) by hour of day"
          className="lg:col-span-7"
        >
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.hourly_patterns || []}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: axisColor }} stroke={gridStroke} />
                <YAxis tick={{ fontSize: 11, fill: axisColor }} stroke={gridStroke} />
                <Tooltip
                  formatter={(v) => [`${v.toLocaleString()} vph`, "Average volume"]}
                  contentStyle={{
                    backgroundColor: isDark ? "#11141C" : "#FFFFFF",
                    borderColor: isDark ? "rgba(238,240,245,0.08)" : "rgba(17,24,39,0.08)",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="avg_volume" name="Average volume" fill="#2563EB" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Congestion distribution"
          subtitle="Severity share across 84,960 corridor events"
          className="lg:col-span-5"
        >
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={analytics?.congestion_distribution || []}
                  dataKey="count"
                  nameKey="level"
                  cx="50%"
                  cy="50%"
                  innerRadius={46}
                  outerRadius={70}
                  paddingAngle={2}
                >
                  {(analytics?.congestion_distribution || []).map((entry) => (
                    <Cell
                      key={entry.level}
                      fill={CONGESTION_COLORS[entry.level]?.hex || "#7A8296"}
                      stroke={isDark ? "#11141C" : "#FFFFFF"}
                      strokeWidth={2}
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v) => [v.toLocaleString(), "Observations"]}
                  contentStyle={{
                    backgroundColor: isDark ? "#11141C" : "#FFFFFF",
                    borderColor: isDark ? "rgba(238,240,245,0.08)" : "rgba(17,24,39,0.08)",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] font-mono">
            {(analytics?.congestion_distribution || []).map((c) => (
              <div
                key={c.level}
                className="flex items-center justify-between rounded bg-slate-50 dark:bg-[#1A1E28]/60 border border-slate-100 dark:border-white/6 px-2.5 py-1"
              >
                <span className="flex items-center gap-1.5 text-slate-700 dark:text-[#A3A9B8]">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: CONGESTION_COLORS[c.level]?.hex }}
                  />
                  {c.level}
                </span>
                <span className="font-medium text-slate-900 dark:text-[#EEF0F5]">{c.percentage}%</span>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>

      {/* System Pipeline Architecture */}
      <section className="rounded-xl border border-slate-200/80 dark:border-white/8 bg-white dark:bg-[#11141C] p-5 shadow-2xs">
        <div className="border-b border-slate-100 dark:border-white/6 pb-3">
          <h3 className="text-[14px] font-medium text-slate-900 dark:text-[#EEF0F5]">
            Processing &amp; modeling pipeline
          </h3>
          <p className="text-[12px] text-slate-500 dark:text-[#7A8296]">
            From raw timestamped records to multi-class predictions and shortest-path alternative routing
          </p>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          {PIPELINE_STAGES.map((stage) => {
            const Icon = stage.icon;
            return (
              <div
                key={stage.num}
                className="rounded-lg border border-slate-100 dark:border-white/6 bg-slate-50/50 dark:bg-[#1A1E28]/40 p-3"
              >
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 dark:text-[#7A8296]">
                  <span>{stage.num}</span>
                  <Icon className="h-3.5 w-3.5 text-slate-500 dark:text-[#A3A9B8]" />
                </div>
                <div className="mt-2 text-[12px] font-medium text-slate-800 dark:text-[#EEF0F5]">
                  {stage.title}
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#7A8296] leading-snug">
                  {stage.desc}
                </p>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200/80 dark:border-white/8 bg-slate-50/80 dark:bg-[#1A1E28]/60 p-3.5 text-[12px]">
          <div className="flex items-center gap-2.5">
            <Navigation className="h-4 w-4 text-[#2563EB] dark:text-[#3B82F6]" />
            <span className="text-slate-700 dark:text-[#A3A9B8]">
              Dijkstra graph engine operates on 60 nodes and 3,540 directed corridor segments to compute alternative travel paths.
            </span>
          </div>
          <button
            onClick={() => onNavigate("routes")}
            className="inline-flex items-center gap-1 font-medium text-[#2563EB] dark:text-[#3B82F6] hover:underline"
          >
            Open route optimizer
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {/* Recent Predictions / Traffic Feed */}
      {recentPredictions.length > 0 && (
        <ChartCard
          title="Recent corridor simulations"
          subtitle="Predictions generated in this browser session"
          action={
            <button
              onClick={() => onNavigate("predict")}
              className="text-[12px] font-medium text-[#2563EB] dark:text-[#3B82F6] hover:underline"
            >
              New prediction →
            </button>
          }
        >
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {recentPredictions.map((p, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-slate-100 dark:border-white/6 bg-slate-50/50 dark:bg-[#1A1E28]/40 p-3 text-[12px]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="font-medium text-slate-900 dark:text-[#EEF0F5] truncate">
                    {p.origin} → {p.destination}
                  </div>
                  <CongestionBadge level={p.predicted_congestion} />
                </div>
                <div className="mt-2 text-[11px] font-mono text-slate-500 dark:text-[#7A8296] space-y-0.5">
                  <div>{p.day_of_week} · {String(p.hour).padStart(2, "0")}:00</div>
                  <div>{p.estimated_avg_speed_kmph} km/h · {p.estimated_travel_time_min} min</div>
                </div>
              </div>
            ))}
          </div>
        </ChartCard>
      )}
    </div>
  );
}
