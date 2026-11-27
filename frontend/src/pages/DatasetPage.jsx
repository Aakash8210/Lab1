import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  Search,
} from "lucide-react";
import { api } from "../services/api";
import { KpiCard } from "../components/KpiCard";
import { CongestionBadge } from "../components/CongestionBadge";
import { EmptyState, ErrorState, LoadingState } from "../components/StateViews";

export function DatasetPage({ onNotify }) {
  const [stats, setStats] = useState(null);
  const [columns, setColumns] = useState([]);
  const [preview, setPreview] = useState(null);
  const [page, setPage] = useState(1);
  const [congFilter, setCongFilter] = useState("");
  const [weatherFilter, setWeatherFilter] = useState("");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("record_id");
  const [sortDir, setSortDir] = useState("asc");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api.getDatasetStatistics(), api.getDatasetColumns()])
      .then(([s, c]) => {
        setStats(s);
        setColumns(c.columns || []);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    api
      .getDatasetPreview({
        page,
        page_size: 20,
        congestion_level: congFilter,
        weather: weatherFilter,
        search,
        sort_by: sortBy,
        sort_dir: sortDir,
      })
      .then(setPreview)
      .catch((err) => setError(err.message));
  }, [page, congFilter, weatherFilter, search, sortBy, sortDir]);

  const toggleSort = (col) => {
    if (sortBy === col) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(col);
      setSortDir("asc");
    }
    setPage(1);
  };

  const handleExportCsv = () => {
    if (!preview?.rows?.length) return;
    const headers = Object.keys(preview.rows[0]);
    const csv = [
      headers.join(","),
      ...preview.rows.map((r) => headers.map((h) => JSON.stringify(r[h] ?? "")).join(",")),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bengaluru_traffic_page_${page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.(`Exported ${preview.rows.length} rows to CSV`);
  };

  if (loading) return <LoadingState message="Loading dataset schema and quality report..." />;
  if (error) return <ErrorState message={error} />;

  return (
    <div className="space-y-6">
      {/* Dataset Overview KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Observations"
          value={stats.cleaned_shape.rows.toLocaleString()}
          subtitle={`${stats.raw_shape.columns} columns × 60 junctions`}
          icon={Database}
        />
        <KpiCard
          title="Duplicate records"
          value={stats.duplicate_rows_removed}
          subtitle="Exact duplicate checks verified"
          icon={Database}
        />
        <KpiCard
          title="Cleaned records"
          value={stats.invalid_values_cleaned.is_weekend_or_holiday}
          subtitle="Flag normalized to boolean"
          icon={AlertTriangle}
        />
        <KpiCard
          title="Temporal coverage"
          value={`${stats.date_range.unique_days} days`}
          subtitle="Jan 5 – Feb 1, 2026"
          icon={Database}
        />
      </div>

      {/* Quality Diagnostics Notice */}
      {stats.warnings?.length > 0 && (
        <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-4 space-y-1">
          <div className="text-[12px] font-medium text-amber-900 dark:text-amber-200">
            Data preprocessing diagnostics
          </div>
          {stats.warnings.map((w, i) => (
            <div key={i} className="flex items-start gap-2 text-[12px] text-amber-800 dark:text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-500" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {/* Column Schema Table */}
      <div className="rounded-xl border border-slate-200/80 dark:border-white/8 bg-white dark:bg-[#11141C] p-5 shadow-2xs">
        <div className="border-b border-slate-100 dark:border-white/6 pb-3 mb-3">
          <h3 className="text-[14px] font-medium text-slate-900 dark:text-[#EEF0F5]">
            Column schema &amp; missing value audit ({columns.length} attributes)
          </h3>
          <p className="text-[12px] text-slate-500 dark:text-[#7A8296]">
            Inspected data types, non-null counts, and unique value cardinality
          </p>
        </div>

        <div className="max-h-60 overflow-y-auto border border-slate-200/80 dark:border-white/8 rounded-lg">
          <table className="w-full text-left text-[12px] font-mono">
            <thead className="sticky top-0 bg-slate-50 dark:bg-[#1A1E28] text-slate-500 dark:text-[#7A8296] border-b border-slate-200/80 dark:border-white/8">
              <tr>
                <th className="px-3 py-2 font-medium font-sans">Column</th>
                <th className="px-3 py-2 font-medium">Data type</th>
                <th className="px-3 py-2 font-medium">Non-null</th>
                <th className="px-3 py-2 font-medium">Missing</th>
                <th className="px-3 py-2 font-medium">Unique</th>
                <th className="px-3 py-2 font-medium font-sans">Sample</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/4">
              {columns.map((c) => (
                <tr key={c.name} className="hover:bg-slate-50/50 dark:hover:bg-[#1A1E28]/40 transition-colors">
                  <td className="px-3 py-1.5 font-medium text-slate-900 dark:text-[#EEF0F5]">{c.name}</td>
                  <td className="px-3 py-1.5 text-slate-500 dark:text-[#7A8296]">{c.dtype}</td>
                  <td className="px-3 py-1.5 tabular-nums text-slate-700 dark:text-[#A3A9B8]">{c.non_null.toLocaleString()}</td>
                  <td className="px-3 py-1.5 tabular-nums text-emerald-600 dark:text-emerald-400">{c.null_count}</td>
                  <td className="px-3 py-1.5 tabular-nums text-slate-700 dark:text-[#A3A9B8]">{c.unique_count.toLocaleString()}</td>
                  <td className="px-3 py-1.5 text-slate-500 dark:text-[#7A8296] truncate max-w-[160px] font-sans">
                    {c.sample_value}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Dataset Records Browser */}
      {preview && (
        <div className="rounded-xl border border-slate-200/80 dark:border-white/8 bg-white dark:bg-[#11141C] p-5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-[14px] font-medium text-slate-900 dark:text-[#EEF0F5]">
                Corridor telemetry records ({preview.total.toLocaleString()} rows)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-[#7A8296]">Click headers to sort</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search corridor or junction..."
                  className="rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#1A1E28] pl-8 pr-3 py-1.5 text-[12px] text-slate-900 dark:text-[#EEF0F5] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
                />
              </div>

              <select
                value={congFilter}
                onChange={(e) => {
                  setCongFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#1A1E28] px-2.5 py-1.5 text-[12px] text-slate-900 dark:text-[#EEF0F5] font-mono focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              >
                <option value="">All severities</option>
                <option value="Low">Low</option>
                <option value="Moderate">Moderate</option>
                <option value="High">High</option>
                <option value="Severe">Severe</option>
              </select>

              <select
                value={weatherFilter}
                onChange={(e) => {
                  setWeatherFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#1A1E28] px-2.5 py-1.5 text-[12px] text-slate-900 dark:text-[#EEF0F5] font-mono focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              >
                <option value="">All weather</option>
                <option value="Clear">Clear</option>
                <option value="Overcast">Overcast</option>
                <option value="Windy">Windy</option>
                <option value="Rain">Rain</option>
                <option value="Fog">Fog</option>
              </select>

              <button
                onClick={handleExportCsv}
                disabled={!preview.rows?.length}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#1A1E28] px-2.5 py-1.5 text-[12px] font-medium text-slate-700 dark:text-[#A3A9B8] hover:bg-slate-50 dark:hover:bg-white/5 disabled:opacity-40 transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            </div>
          </div>

          {preview.rows.length === 0 ? (
            <EmptyState
              title="No matching records found"
              message="Adjust search query or clear filters to view telemetry records."
            />
          ) : (
            <>
              <div className="max-h-[420px] overflow-auto border border-slate-200/80 dark:border-white/8 rounded-lg">
                <table className="w-full text-left text-[12px] font-mono">
                  <thead className="sticky top-0 bg-slate-50 dark:bg-[#1A1E28] text-slate-500 dark:text-[#7A8296] border-b border-slate-200/80 dark:border-white/8">
                    <tr>
                      {[
                        { key: "timestamp", label: "Timestamp" },
                        { key: "origin", label: "Origin" },
                        { key: "destination", label: "Destination" },
                        { key: "traffic_volume_vph", label: "Volume" },
                        { key: "volume_capacity_ratio", label: "V/C" },
                        { key: "avg_speed_kmph", label: "Speed" },
                        { key: "travel_time_min", label: "Time" },
                        { key: "weather", label: "Weather" },
                        { key: "congestion_level", label: "Congestion" },
                      ].map((col) => (
                        <th
                          key={col.key}
                          onClick={() => toggleSort(col.key)}
                          className="px-3 py-2 cursor-pointer hover:text-slate-900 dark:hover:text-[#EEF0F5] transition-colors"
                        >
                          <div className="flex items-center gap-1">
                            <span>{col.label}</span>
                            <ArrowUpDown className="h-3 w-3 opacity-50" />
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/4">
                    {preview.rows.map((row) => (
                      <tr key={row.record_id} className="hover:bg-slate-50/50 dark:hover:bg-[#1A1E28]/40 transition-colors">
                        <td className="px-3 py-1.5 whitespace-nowrap text-slate-500 dark:text-[#7A8296]">{row.timestamp}</td>
                        <td className="px-3 py-1.5 font-sans font-medium text-slate-800 dark:text-[#EEF0F5]">{row.origin}</td>
                        <td className="px-3 py-1.5 font-sans text-slate-600 dark:text-[#A3A9B8]">{row.destination}</td>
                        <td className="px-3 py-1.5 tabular-nums">{row.traffic_volume_vph}</td>
                        <td className="px-3 py-1.5 tabular-nums text-slate-600 dark:text-[#A3A9B8]">{row.volume_capacity_ratio}</td>
                        <td className="px-3 py-1.5 tabular-nums">{row.avg_speed_kmph} km/h</td>
                        <td className="px-3 py-1.5 tabular-nums">{row.travel_time_min} min</td>
                        <td className="px-3 py-1.5 font-sans text-slate-600 dark:text-[#A3A9B8]">{row.weather}</td>
                        <td className="px-3 py-1.5">
                          <CongestionBadge level={row.congestion_level} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination Footer */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[12px] text-slate-500 dark:text-[#7A8296]">
                <span className="font-mono">
                  Page {preview.page} of {preview.total_pages} ({preview.total.toLocaleString()} records)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={preview.page <= 1}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-white/10 px-2.5 py-1 text-slate-700 dark:text-[#A3A9B8] hover:bg-slate-50 dark:hover:bg-white/5 disabled:opacity-40 transition-colors"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Previous
                  </button>
                  <button
                    onClick={() => setPage((p) => Math.min(preview.total_pages, p + 1))}
                    disabled={preview.page >= preview.total_pages}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-white/10 px-2.5 py-1 text-slate-700 dark:text-[#A3A9B8] hover:bg-slate-50 dark:hover:bg-white/5 disabled:opacity-40 transition-colors"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
