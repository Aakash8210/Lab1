import React, { useEffect, useMemo, useState } from "react";
import { Info, MapPin, Search, X } from "lucide-react";
import { CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";
import { api } from "../services/api";
import { useTheme } from "../context/ThemeContext";
import { CongestionBadge, CONGESTION_COLORS } from "../components/CongestionBadge";
import { EmptyState, ErrorState, LoadingState } from "../components/StateViews";

const HOURS = [
  { value: "", label: "All hours" },
  { value: "7", label: "07:00 AM" },
  { value: "9", label: "09:00 AM (Peak)" },
  { value: "13", label: "01:00 PM" },
  { value: "17", label: "05:00 PM (Peak)" },
  { value: "19", label: "07:00 PM (Peak)" },
  { value: "22", label: "10:00 PM" },
];

export function TrafficMapPage({ refreshKey }) {
  const { isDark } = useTheme();
  const [hour, setHour] = useState("");
  const [date, setDate] = useState("");
  const [congFilter, setCongFilter] = useState("");
  const [search, setSearch] = useState("");
  const [dates, setDates] = useState([]);
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .getTrafficAnalytics({})
      .then((res) => setDates(res?.filter_options?.dates || []))
      .catch(() => {});
  }, []);

  const loadMap = () => {
    setLoading(true);
    setError("");
    api
      .getLocations({
        hour: hour === "" ? undefined : Number(hour),
        date: date || undefined,
        congestion_level: congFilter || undefined,
      })
      .then((res) => {
        setData(res);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadMap();
  }, [hour, date, congFilter, refreshKey]);

  const filteredLocations = useMemo(() => {
    const locs = data?.locations || [];
    if (!search.trim()) return locs;
    const q = search.trim().toLowerCase();
    return locs.filter(
      (l) => l.location.toLowerCase().includes(q) || l.zone.toLowerCase().includes(q)
    );
  }, [data, search]);

  return (
    <div className="space-y-4">
      {/* Notice Bar */}
      <div className="flex items-start gap-2 rounded-lg border border-slate-200/80 dark:border-white/8 bg-white dark:bg-[#11141C] px-3.5 py-2.5 text-[12px] text-slate-500 dark:text-[#7A8296]">
        <Info className="h-4 w-4 shrink-0 mt-0.5 text-slate-400 dark:text-[#7A8296]" />
        <span>
          <strong className="text-slate-800 dark:text-[#EEF0F5]">Historical geospatial console (Jan 5 – Feb 1, 2026):</strong>{" "}
          Aggregated traffic observations across 60 reference Bengaluru junctions.
        </span>
      </div>

      {error && <ErrorState message={error} onRetry={loadMap} />}
      {loading && <LoadingState message="Loading Bengaluru geospatial traffic console..." />}

      {!loading && !error && data && (
        <div className="relative overflow-hidden rounded-xl border border-slate-200/80 dark:border-white/8 bg-white dark:bg-[#11141C] shadow-2xs">
          {/* Floating Control Card */}
          <div className="z-[400] border-b border-slate-200/80 dark:border-white/8 bg-white/95 dark:bg-[#11141C]/95 p-3.5 backdrop-blur-md lg:absolute lg:left-3 lg:top-3 lg:w-72 lg:rounded-lg lg:border lg:shadow-md">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[12px] font-medium text-slate-900 dark:text-[#EEF0F5]">
                Map controls
              </span>
              <span className="text-[11px] font-mono text-slate-400 dark:text-[#7A8296]">
                {filteredLocations.length} nodes
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search junction or zone..."
                  className="w-full rounded-md border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#1A1E28] pl-8 pr-3 py-1.5 text-[12px] text-slate-900 dark:text-[#EEF0F5] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  aria-label="Filter by date"
                  className="rounded-md border border-slate-200 dark:border-white/10 bg-white dark:bg-[#1A1E28] px-2 py-1.5 text-[11px] text-slate-900 dark:text-[#EEF0F5] focus:outline-none focus:ring-1 focus:ring-[#2563EB] font-mono"
                >
                  <option value="">All dates</option>
                  {dates.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
                <select
                  value={hour}
                  onChange={(e) => setHour(e.target.value)}
                  aria-label="Filter by time"
                  className="rounded-md border border-slate-200 dark:border-white/10 bg-white dark:bg-[#1A1E28] px-2 py-1.5 text-[11px] text-slate-900 dark:text-[#EEF0F5] focus:outline-none focus:ring-1 focus:ring-[#2563EB] font-mono"
                >
                  {HOURS.map((h) => (
                    <option key={h.label} value={h.value}>{h.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <select
                  value={congFilter}
                  onChange={(e) => setCongFilter(e.target.value)}
                  aria-label="Filter by congestion"
                  className="w-full rounded-md border border-slate-200 dark:border-white/10 bg-white dark:bg-[#1A1E28] px-2 py-1.5 text-[11px] text-slate-900 dark:text-[#EEF0F5] focus:outline-none focus:ring-1 focus:ring-[#2563EB] font-mono"
                >
                  <option value="">All severities</option>
                  <option value="Low">Low</option>
                  <option value="Moderate">Moderate</option>
                  <option value="High">High</option>
                  <option value="Severe">Severe</option>
                </select>
              </div>
            </div>
          </div>

          {/* Floating Legend */}
          <div className="z-[400] flex flex-wrap items-center gap-3 border-b border-slate-200/80 dark:border-white/8 bg-white/95 dark:bg-[#11141C]/95 backdrop-blur-md px-3 py-1.5 text-[11px] lg:absolute lg:bottom-3 lg:left-3 lg:rounded-md lg:border lg:shadow-md">
            <span className="font-mono text-slate-500 dark:text-[#7A8296]">Severity:</span>
            {["Low", "Moderate", "High", "Severe"].map((lvl) => (
              <span key={lvl} className="inline-flex items-center gap-1.5 text-slate-700 dark:text-[#A3A9B8]">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: CONGESTION_COLORS[lvl].hex }}
                />
                <span>{lvl}</span>
              </span>
            ))}
          </div>

          {/* Floating Selected Junction Details */}
          {selected && (
            <div className="z-[400] border-b border-slate-200/80 dark:border-white/8 bg-white/95 dark:bg-[#11141C]/95 backdrop-blur-md p-4 lg:absolute lg:right-3 lg:top-3 lg:w-80 lg:rounded-xl lg:border lg:shadow-md transition-colors">
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-white/6 pb-2.5">
                <div className="flex items-center gap-2">
                  <div className="flex h-6 w-6 items-center justify-center rounded bg-[#2563EB]/10 text-[#2563EB]">
                    <MapPin className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <h3 className="text-[13px] font-medium text-slate-900 dark:text-[#EEF0F5]">{selected.location}</h3>
                    <p className="text-[11px] text-slate-500 dark:text-[#7A8296] font-mono">{selected.zone} Sector</p>
                  </div>
                </div>
                <button
                  onClick={() => setSelected(null)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A1E28] hover:text-slate-900 dark:hover:text-[#EEF0F5]"
                  aria-label="Close details panel"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 space-y-2.5">
                <div className="flex items-center justify-between rounded-md bg-slate-50 dark:bg-[#1A1E28]/60 px-2.5 py-1.5 border border-slate-100 dark:border-white/6">
                  <span className="text-[11px] text-slate-600 dark:text-[#A3A9B8]">Dominant congestion</span>
                  <CongestionBadge level={selected.dominant_congestion} />
                </div>

                <div className="grid grid-cols-2 gap-2 text-[12px]">
                  <div className="rounded-lg border border-slate-100 dark:border-white/6 bg-slate-50/50 dark:bg-[#1A1E28]/40 p-2">
                    <div className="text-[10px] font-mono text-slate-500 dark:text-[#7A8296]">Average speed</div>
                    <div className="mt-0.5 text-[15px] font-medium text-slate-900 dark:text-[#EEF0F5] font-mono tabular-nums">
                      {selected.avg_speed_kmph} km/h
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-100 dark:border-white/6 bg-slate-50/50 dark:bg-[#1A1E28]/40 p-2">
                    <div className="text-[10px] font-mono text-slate-500 dark:text-[#7A8296]">Volume</div>
                    <div className="mt-0.5 text-[15px] font-medium text-slate-900 dark:text-[#EEF0F5] font-mono tabular-nums">
                      {selected.avg_volume_vph} vph
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-100 dark:border-white/6 bg-slate-50/50 dark:bg-[#1A1E28]/40 p-2">
                    <div className="text-[10px] font-mono text-slate-500 dark:text-[#7A8296]">Average delay</div>
                    <div className="mt-0.5 text-[15px] font-medium text-slate-900 dark:text-[#EEF0F5] font-mono tabular-nums">
                      {selected.avg_delay_min} min
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-100 dark:border-white/6 bg-slate-50/50 dark:bg-[#1A1E28]/40 p-2">
                    <div className="text-[10px] font-mono text-slate-500 dark:text-[#7A8296]">Severe / High</div>
                    <div className="mt-0.5 text-[15px] font-medium text-[#EF4444] font-mono tabular-nums">
                      {selected.high_severe_pct}%
                    </div>
                  </div>
                </div>

                <div className="text-[11px] font-mono text-slate-400 dark:text-[#7A8296]">
                  {selected.total_records.toLocaleString()} historical observations logged
                </div>
              </div>
            </div>
          )}

          {/* Map Viewport */}
          {filteredLocations.length === 0 ? (
            <div className="p-8">
              <EmptyState
                title="No junctions match active filters"
                message="Clear search query or severity filter above."
              />
            </div>
          ) : (
            <div className="h-[540px] lg:h-[calc(100vh-190px)] min-h-[480px] w-full">
              <MapContainer
                center={[12.9716, 77.5946]}
                zoom={11}
                style={{ height: "100%", width: "100%" }}
              >
                <TileLayer
                  attribution='&copy; OpenStreetMap contributors'
                  url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                {filteredLocations.map((loc) => {
                  const color = CONGESTION_COLORS[loc.dominant_congestion]?.hex || "#2563EB";
                  const isSel = selected?.location === loc.location;
                  return (
                    <CircleMarker
                      key={loc.location}
                      center={[loc.latitude, loc.longitude]}
                      radius={isSel ? 9 : 6}
                      pathOptions={{
                        color: isSel ? "#2563EB" : isDark ? "#07080D" : "#FFFFFF",
                        weight: isSel ? 2.5 : 1.5,
                        fillColor: color,
                        fillOpacity: 0.95,
                      }}
                      eventHandlers={{
                        click: () => setSelected(loc),
                      }}
                    >
                      <Popup>
                        <div className="text-xs space-y-1 font-mono">
                          <p className="font-sans font-medium text-sm">{loc.location}</p>
                          <p className="text-slate-500">{loc.zone} Sector</p>
                          <p>Severity: <strong>{loc.dominant_congestion}</strong></p>
                          <p>Speed: <strong>{loc.avg_speed_kmph} km/h</strong></p>
                          <p>Volume: <strong>{loc.avg_volume_vph} vph</strong></p>
                        </div>
                      </Popup>
                    </CircleMarker>
                  );
                })}
              </MapContainer>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
