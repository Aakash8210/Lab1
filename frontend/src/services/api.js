const API_BASE = "/api";

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      detail = err.detail || detail;
    } catch {
      // ignore parse failure
    }
    throw new Error(detail);
  }
  return res.json();
}

function buildQuery(params = {}) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") {
      sp.append(k, String(v));
    }
  });
  const q = sp.toString();
  return q ? `?${q}` : "";
}

export const api = {
  getHealth: () => request("/health"),
  getDashboardSummary: (filters) => request(`/dashboard/summary${buildQuery(filters)}`),
  getTrafficAnalytics: (filters) => request(`/analytics/traffic${buildQuery(filters)}`),
  getHotspots: (limit = 20) => request(`/analytics/hotspots?limit=${limit}`),
  getLocations: (params) =>
    request(
      `/traffic/locations${buildQuery(
        typeof params === "object" && params !== null ? params : { hour: params }
      )}`
    ),
  getTrafficHistory: (params) => request(`/traffic/history${buildQuery(params)}`),
  getRouteMeta: (origin, destination) =>
    request(`/traffic/route-meta${buildQuery({ origin, destination })}`),
  predictCongestion: (payload) =>
    request("/predict/congestion", { method: "POST", body: JSON.stringify(payload) }),
  recommendRoutes: (payload) =>
    request("/routes/recommend", { method: "POST", body: JSON.stringify(payload) }),
  getModelPerformance: () => request("/models/performance"),
  getDatasetPreview: (params) => request(`/dataset/preview${buildQuery(params)}`),
  getDatasetColumns: () => request("/dataset/columns"),
  getDatasetStatistics: () => request("/dataset/statistics"),
};
