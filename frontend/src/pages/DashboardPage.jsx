import React, { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Car,
  Gauge,
  MapPin,
  RotateCcw,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../services/api";
import { useTheme } from "../context/ThemeContext";
import { KpiCard } from "../components/KpiCard";
import { ChartCard } from "../components/ChartCard";
import { CONGESTION_COLORS } from "../components/CongestionBadge";
import { EmptyState, ErrorState, LoadingState } from "../components/StateViews";

export function DashboardPage({ refreshKey }) {
  const { isDark } = useTheme();
  const [filters, setFilters] = useState({
    date: "",
    hour: "",
    zone: "",
    origin: "",
    congestion_level: "",
  });
  const [summary, setSummary] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [perf, setPerf] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchData = (activeFilters) => {
    setLoading(true);
    setError("");
    Promise.all([
      api.getDashboardSummary(activeFilters),
      api.getTrafficAnalytics(activeFilters),
      api.getModelPerformance(),
    ])
      .then(([sumRes, anaRes, perfRes]) => {
        setSummary(sumRes);
        setAnalytics(anaRes);
        setPerf(perfRes);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchData(filters);
  }, [filters, refreshKey]);

  const handleReset = () =>
    setFilters({ date: "", hour: "", zone: "", origin: "", congestion_level: "" });

  const opts = analytics?.filter_options || {};

  const gridStroke = isDark ? "rgba(238, 240, 245, 0.06)" : "rgba(17, 24, 39, 0.06)";
  const axisColor = isDark ? "#7A8296" : "#6B7487";

  const heatCellClass = (pct, level) => {
    if (pct >= 40) {
      if (level === "Severe") return "bg-rose-500 text-white font-medium";
      if (level === "High") return "bg-orange-500 text-white font-medium";
      if (level === "Moderate") return "bg-amber-500 text-slate-950 font-medium";
      return "bg-emerald-600 text-white font-medium";
    }
    if (pct >= 20) {
      if (level === "Severe") return "bg-rose-500/15 text-rose-700 dark:text-rose-400";
      if (level === "High") return "bg-orange-500/15 text-orange-700 dark:text-orange-400";
      if (level === "Moderate") return "bg-amber-500/15 text-amber-700 dark:text-amber-400";
      return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400";
    }
    return "bg-slate-100/60 dark:bg-[#1A1E28]/40 text-slate-500 dark:text-[#7A8296]";
  };

  return (
    <div className="space-y-6">
      {/* Refined Operational Filter Bar */}
      <div className="rounded-xl border border-slate-200/80 dark:border-white/8 bg-white dark:bg-[#11141C] p-4 shadow-2xs">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6 items-end">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-[#7A8296] mb-1">
              Date window
            </label>
            <select
              value={filters.date}
              onChange={(e) => setFilters((f) => ({ ...f, date: e.target.value }))}
              className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#1A1E28] px-3 py-1.5 text-[12px] text-slate-900 dark:text-[#EEF0F5] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
            >
              <option value="">All dates (28 days)</option>
              {(opts.dates || []).map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-[#7A8296] mb-1">
              Hour of day
            </label>
            <select
              value={filters.hour}
              onChange={(e) => setFilters((f) => ({ ...f, hour: e.target.value }))}
              className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#1A1E28] px-3 py-1.5 text-[12px] text-slate-900 dark:text-[#EEF0F5] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
            >
              <option value="">All hours</option>
              {(opts.hours || []).map((h) => (
                <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-[#7A8296] mb-1">
              City zone
            </label>
            <select
              value={filters.zone}
              onChange={(e) => setFilters((f) => ({ ...f, zone: e.target.value }))}
              className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#1A1E28] px-3 py-1.5 text-[12px] text-slate-900 dark:text-[#EEF0F5] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
            >
              <option value="">All zones (5)</option>
              {(opts.zones || []).map((z) => (
                <option key={z} value={z}>{z}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-[#7A8296] mb-1">
              Origin junction
            </label>
            <select
              value={filters.origin}
              onChange={(e) => setFilters((f) => ({ ...f, origin: e.target.value }))}
              className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#1A1E28] px-3 py-1.5 text-[12px] text-slate-900 dark:text-[#EEF0F5] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
            >
              <option value="">All 60 junctions</option>
              {(opts.locations || []).map((loc) => (
                <option key={loc} value={loc}>{loc}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-[#7A8296] mb-1">
              Congestion level
            </label>
            <select
              value={filters.congestion_level}
              onChange={(e) => setFilters((f) => ({ ...f, congestion_level: e.target.value }))}
              className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#1A1E28] px-3 py-1.5 text-[12px] text-slate-900 dark:text-[#EEF0F5] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
            >
              <option value="">All levels</option>
              {(opts.congestion_levels || []).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <button
            onClick={handleReset}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1A1E28] px-3 py-1.5 text-[12px] font-medium text-slate-700 dark:text-[#A3A9B8] hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset filters
          </button>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={() => fetchData(filters)} />}
      {loading && <LoadingState message="Calculating analytics across filtered corridor events..." />}

      {!loading && !error && summary && analytics && (
        <>
          {/* Top 5 KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <KpiCard
              title="Observations"
              value={summary.total_records.toLocaleString()}
              subtitle={`${summary.monitored_routes.toLocaleString()} corridors`}
              icon={Activity}
            />
            <KpiCard
              title="Average vehicle volume"
              value={summary.avg_traffic_volume_vph}
              unit="vph"
              subtitle="Vehicles per hour"
              icon={Car}
            />
            <KpiCard
              title="Average vehicle speed"
              value={summary.avg_speed_kmph}
              unit="km/h"
              subtitle={`Mean delay: ${summary.avg_delay_min} min`}
              icon={Gauge}
            />
            <KpiCard
              title="Severe & high share"
              value={`${summary.high_severe_pct}%`}
              subtitle={`${summary.high_severe_records.toLocaleString()} records`}
              icon={AlertTriangle}
            />
            <KpiCard
              title="Monitored junctions"
              value={summary.monitored_locations}
              subtitle="Across Bengaluru"
              icon={MapPin}
            />
          </div>

          {summary.total_records === 0 ? (
            <EmptyState
              title="No observations match active filter selections"
              message="Clear or adjust the filters above to inspect historical observations."
              action={
                <button
                  onClick={handleReset}
                  className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-blue-600 transition-colors"
                >
                  Reset all filters
                </button>
              }
            />
          ) : (
            <div className="grid gap-6 lg:grid-cols-2">
              {/* 1. Traffic Volume Over Time */}
              <ChartCard title="Daily volume trend" subtitle="Mean corridor volume (vph) across calendar days">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={analytics.time_series}>
                      <defs>
                        <linearGradient id="volumeGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#2563EB" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#2563EB" stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: axisColor }} stroke={gridStroke} />
                      <YAxis tick={{ fontSize: 11, fill: axisColor }} stroke={gridStroke} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: isDark ? "#11141C" : "#FFFFFF",
                          borderColor: isDark ? "rgba(238,240,245,0.08)" : "rgba(17,24,39,0.08)",
                          borderRadius: 8,
                          fontSize: 12,
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="avg_volume"
                        name="Avg volume (vph)"
                        stroke="#2563EB"
                        fill="url(#volumeGrad)"
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </ChartCard>

              {/* 2. Average Speed Trends */}
              <ChartCard title="Average speed trend" subtitle="Daily mean vehicle speed (km/h)">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={analytics.time_series}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: axisColor }} stroke={gridStroke} />
                      <YAxis tick={{ fontSize: 11, fill: axisColor }} stroke={gridStroke} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: isDark ? "#11141C" : "#FFFFFF",
                          borderColor: isDark ? "rgba(238,240,245,0.08)" : "rgba(17,24,39,0.08)",
                          borderRadius: 8,
                          fontSize: 12,
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="avg_speed"
                        name="Avg speed (km/h)"
                        stroke="#10B981"
                        strokeWidth={2}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </ChartCard>

              {/* 3. Congestion Category Distribution */}
              <ChartCard title="Congestion distribution" subtitle="Low, moderate, high, and severe share">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={analytics.congestion_distribution}
                        dataKey="count"
                        nameKey="level"
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={88}
                        paddingAngle={2}
                        label={({ level, percentage }) => `${level} ${percentage}%`}
                      >
                        {analytics.congestion_distribution.map((entry) => (
                          <Cell
                            key={entry.level}
                            fill={CONGESTION_COLORS[entry.level]?.hex || "#7A8296"}
                            stroke={isDark ? "#11141C" : "#FFFFFF"}
                            strokeWidth={2}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(v) => v.toLocaleString()}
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
              </ChartCard>

              {/* 4. Hourly Congestion Heatmap */}
              <ChartCard
                title="Hourly congestion distribution"
                subtitle="Severity percentage breakdown across the 24-hour cycle"
              >
                <div className="overflow-x-auto max-h-64">
                  <table className="w-full text-center text-[12px] border-collapse font-mono">
                    <thead>
                      <tr className="text-slate-500 dark:text-[#7A8296] border-b border-slate-100 dark:border-white/6 sticky top-0 bg-white dark:bg-[#11141C]">
                        <th className="py-1.5 text-left font-medium">Hour</th>
                        <th className="py-1.5 font-medium text-emerald-600 dark:text-emerald-400">Low</th>
                        <th className="py-1.5 font-medium text-amber-600 dark:text-amber-400">Moderate</th>
                        <th className="py-1.5 font-medium text-orange-600 dark:text-orange-400">High</th>
                        <th className="py-1.5 font-medium text-rose-600 dark:text-rose-400">Severe</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/4">
                      {(analytics.hourly_heatmap || []).map((row) => (
                        <tr key={row.hour}>
                          <td className="py-1.5 text-left font-medium text-slate-800 dark:text-[#EEF0F5]">
                            {row.label}
                          </td>
                          {["Low", "Moderate", "High", "Severe"].map((lvl) => (
                            <td key={lvl} className="p-1">
                              <span
                                className={`block rounded py-1 px-1.5 text-[11px] tabular-nums transition-colors ${heatCellClass(
                                  row[lvl],
                                  lvl
                                )}`}
                              >
                                {row[lvl]}%
                              </span>
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </ChartCard>

              {/* 5. Weekday vs Weekend Patterns */}
              <ChartCard title="Weekday vs weekend patterns" subtitle="Average speed vs high/severe congestion share">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.weekday_vs_weekend}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                      <XAxis dataKey="category" tick={{ fontSize: 11, fill: axisColor }} stroke={gridStroke} />
                      <YAxis tick={{ fontSize: 11, fill: axisColor }} stroke={gridStroke} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: isDark ? "#11141C" : "#FFFFFF",
                          borderColor: isDark ? "rgba(238,240,245,0.08)" : "rgba(17,24,39,0.08)",
                          borderRadius: 8,
                          fontSize: 12,
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar dataKey="avg_speed" name="Avg speed (km/h)" fill="#10B981" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="high_severe_pct" name="High/Severe share (%)" fill="#F97316" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </ChartCard>

              {/* 6. Top Congested Locations */}
              <ChartCard title="Top congested junctions" subtitle="Ranked by congestion severity score">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={analytics.top_congested_locations}
                      layout="vertical"
                      margin={{ left: 24 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                      <XAxis type="number" tick={{ fontSize: 11, fill: axisColor }} stroke={gridStroke} />
                      <YAxis dataKey="location" type="category" width={115} tick={{ fontSize: 10, fill: axisColor }} stroke={gridStroke} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: isDark ? "#11141C" : "#FFFFFF",
                          borderColor: isDark ? "rgba(238,240,245,0.08)" : "rgba(17,24,39,0.08)",
                          borderRadius: 8,
                          fontSize: 12,
                        }}
                      />
                      <Bar dataKey="severity_score" name="Severity score" fill="#EF4444" radius={[0, 3, 3, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </ChartCard>

              {/* 7. Actual vs Predicted Speed Curves */}
              {perf?.actual_vs_predicted_sample && (
                <ChartCard
                  title="Actual vs predicted speed (Holdout test)"
                  subtitle="XGBoost regression predictions vs true values on chronological test set"
                  className="lg:col-span-2"
                >
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={perf.actual_vs_predicted_sample.slice(0, 60)}>
                        <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                        <XAxis dataKey="index" tick={{ fontSize: 11, fill: axisColor }} stroke={gridStroke} />
                        <YAxis tick={{ fontSize: 11, fill: axisColor }} stroke={gridStroke} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: isDark ? "#11141C" : "#FFFFFF",
                            borderColor: isDark ? "rgba(238,240,245,0.08)" : "rgba(17,24,39,0.08)",
                            borderRadius: 8,
                            fontSize: 12,
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Line type="monotone" dataKey="actual_speed" name="Actual speed (km/h)" stroke="#10B981" dot={false} strokeWidth={2} />
                        <Line type="monotone" dataKey="predicted_speed" name="Predicted speed (km/h)" stroke="#2563EB" dot={false} strokeWidth={2} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </ChartCard>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
