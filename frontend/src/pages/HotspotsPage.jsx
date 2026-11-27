import React, { useEffect, useState } from "react";
import { Flame, Gauge, MapPin, ShieldAlert } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";
import { api } from "../services/api";
import { useTheme } from "../context/ThemeContext";
import { KpiCard } from "../components/KpiCard";
import { ChartCard } from "../components/ChartCard";
import { ErrorState, LoadingState } from "../components/StateViews";

export function HotspotsPage({ refreshKey }) {
  const { isDark } = useTheme();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    setError("");
    api
      .getHotspots(25)
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [refreshKey]);

  if (loading) return <LoadingState message="Analyzing Bengaluru congestion hotspot rankings..." />;
  if (error) return <ErrorState message={error} />;

  const top = data.hotspots[0];
  const gridStroke = isDark ? "rgba(238, 240, 245, 0.06)" : "rgba(17, 24, 39, 0.06)";
  const axisColor = isDark ? "#7A8296" : "#6B7487";

  return (
    <div className="space-y-6">
      {/* Summary KPI row */}
      {top && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            title="Primary hotspot"
            value={top.location}
            subtitle={`${top.zone} Sector · Score ${top.severity_score}`}
            icon={Flame}
          />
          <KpiCard
            title="Severe congestion share"
            value={`${top.severe_pct}%`}
            subtitle={`${top.high_severe_pct}% High or Severe`}
            icon={ShieldAlert}
          />
          <KpiCard
            title="Mean hotspot speed"
            value={top.avg_speed_kmph}
            unit="km/h"
            subtitle={`Average delay: ${top.avg_delay_min} min`}
            icon={Gauge}
          />
          <KpiCard
            title="Ranked junctions"
            value={data.hotspots.length}
            subtitle="Formula: Severe*1.0 + High*0.6"
            icon={MapPin}
          />
        </div>
      )}

      {/* Horizontal Ranking Chart + Geographical Hotspot Map */}
      <div className="grid gap-6 lg:grid-cols-12">
        <ChartCard
          title="Top 15 congestion hotspots"
          subtitle="Ranked by cumulative congestion severity score"
          className="lg:col-span-6"
        >
          <div className="h-[380px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.hotspots.slice(0, 15)}
                layout="vertical"
                margin={{ left: 24 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: axisColor }} stroke={gridStroke} />
                <YAxis dataKey="location" type="category" width={125} tick={{ fontSize: 10, fill: axisColor }} stroke={gridStroke} />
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

        <ChartCard
          title="Geographical hotspot intensity"
          subtitle="Marker scale reflects severity score across Bengaluru"
          className="lg:col-span-6"
        >
          <div className="h-[380px] overflow-hidden rounded-lg border border-slate-200/80 dark:border-white/8">
            <MapContainer center={[12.9716, 77.5946]} zoom={11} style={{ height: "100%", width: "100%" }}>
              <TileLayer
                attribution='&copy; OpenStreetMap contributors'
                url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {data.hotspots.map((h) => {
                const fill = h.rank <= 5 ? "#EF4444" : h.rank <= 15 ? "#F97316" : "#F59E0B";
                const radius = Math.max(5, Math.min(13, h.severity_score / 2.8));
                return (
                  <CircleMarker
                    key={h.location}
                    center={[h.latitude, h.longitude]}
                    radius={radius}
                    pathOptions={{
                      color: isDark ? "#07080D" : "#FFFFFF",
                      fillColor: fill,
                      fillOpacity: 0.9,
                      weight: 1.5,
                    }}
                  >
                    <Popup>
                      <div className="text-xs space-y-1 font-mono">
                        <p className="font-bold font-sans text-sm">{h.location}</p>
                        <p className="text-slate-500">Rank #{h.rank} · {h.zone} Sector</p>
                        <p>Severity score: <strong>{h.severity_score}</strong></p>
                        <p>Speed: <strong>{h.avg_speed_kmph} km/h</strong></p>
                        <p>Severe rate: <strong>{h.severe_pct}%</strong></p>
                      </div>
                    </Popup>
                  </CircleMarker>
                );
              })}
            </MapContainer>
          </div>
        </ChartCard>
      </div>

      {/* Leaderboard Table */}
      <ChartCard title="Hotspot ranking leaderboard" subtitle="Comprehensive tabular metrics for top congested junctions">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12px] border-collapse font-mono">
            <thead>
              <tr className="border-b border-slate-100 dark:border-white/6 text-slate-500 dark:text-[#7A8296]">
                <th className="py-2 px-3 font-medium">Rank</th>
                <th className="py-2 px-3 font-medium font-sans">Junction</th>
                <th className="py-2 px-3 font-medium font-sans">Zone</th>
                <th className="py-2 px-3 font-medium">Severity score</th>
                <th className="py-2 px-3 font-medium">Average speed</th>
                <th className="py-2 px-3 font-medium">Severe share</th>
                <th className="py-2 px-3 font-medium">High / Severe share</th>
                <th className="py-2 px-3 font-medium">Average delay</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/4">
              {data.hotspots.map((h) => (
                <tr key={h.location} className="hover:bg-slate-50/50 dark:hover:bg-[#1A1E28]/40 transition-colors">
                  <td className="py-2 px-3">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-slate-100 dark:bg-[#1A1E28] text-[11px] font-medium text-slate-700 dark:text-[#A3A9B8]">
                      {h.rank}
                    </span>
                  </td>
                  <td className="py-2 px-3 font-sans font-medium text-slate-900 dark:text-[#EEF0F5]">
                    {h.location}
                  </td>
                  <td className="py-2 px-3 font-sans text-slate-500 dark:text-[#7A8296]">{h.zone}</td>
                  <td className="py-2 px-3 font-medium text-[#EF4444] tabular-nums">{h.severity_score}</td>
                  <td className="py-2 px-3 tabular-nums text-slate-700 dark:text-[#A3A9B8]">{h.avg_speed_kmph} km/h</td>
                  <td className="py-2 px-3 tabular-nums text-slate-700 dark:text-[#A3A9B8]">{h.severe_pct}%</td>
                  <td className="py-2 px-3 tabular-nums text-slate-700 dark:text-[#A3A9B8]">{h.high_severe_pct}%</td>
                  <td className="py-2 px-3 tabular-nums text-slate-700 dark:text-[#A3A9B8]">+{h.avg_delay_min} min</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  );
}
