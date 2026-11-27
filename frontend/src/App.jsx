import React, { useEffect, useState } from "react";
import { ThemeProvider } from "./context/ThemeContext";
import { Sidebar } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import { Toast } from "./components/StateViews";
import { api } from "./services/api";
import { HomePage } from "./pages/HomePage";
import { DashboardPage } from "./pages/DashboardPage";
import { PredictionPage } from "./pages/PredictionPage";
import { TrafficMapPage } from "./pages/TrafficMapPage";
import { RoutesPage } from "./pages/RoutesPage";
import { HotspotsPage } from "./pages/HotspotsPage";
import { ModelsPage } from "./pages/ModelsPage";
import { DatasetPage } from "./pages/DatasetPage";

const PAGE_META = {
  home: {
    group: "Overview",
    title: "Overview",
    subtitle: "Bengaluru urban corridor network · 60 monitored junctions",
  },
  dashboard: {
    group: "Intelligence",
    title: "Analytics dashboard",
    subtitle: "Corridor telemetry, hourly distribution & actual vs predicted speed",
  },
  predict: {
    group: "Intelligence",
    title: "Traffic prediction",
    subtitle: "XGBoost congestion & speed forecasting with SHAP explainability",
  },
  map: {
    group: "Intelligence",
    title: "Historical traffic map",
    subtitle: "Cartographic view across 60 reference Bengaluru junctions",
  },
  routes: {
    group: "Intelligence",
    title: "Route recommendation",
    subtitle: "Dijkstra shortest-path & alternative corridor routing",
  },
  hotspots: {
    group: "Intelligence",
    title: "Hotspot analysis",
    subtitle: "Ranked Bengaluru junctions by congestion severity score",
  },
  models: {
    group: "Model & data",
    title: "Model performance",
    subtitle: "XGBoost vs Random Forest on chronological holdout test split",
  },
  dataset: {
    group: "Model & data",
    title: "Dataset explorer",
    subtitle: "Data quality report, column schema & corridor records",
  },
};

function MainContent() {
  const [activePage, setActivePage] = useState("home");
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [health, setHealth] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    api.getHealth().then(setHealth).catch(() => setHealth({ status: "error" }));
  }, [refreshKey]);

  const notify = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const handleRefresh = () => {
    setRefreshKey((k) => k + 1);
    notify("Refreshed intelligence view from backend");
  };

  const meta = PAGE_META[activePage] || PAGE_META.home;

  const renderPage = () => {
    switch (activePage) {
      case "home":
        return <HomePage onNavigate={setActivePage} refreshKey={refreshKey} />;
      case "dashboard":
        return <DashboardPage refreshKey={refreshKey} />;
      case "predict":
        return <PredictionPage onNotify={notify} />;
      case "map":
        return <TrafficMapPage refreshKey={refreshKey} />;
      case "routes":
        return <RoutesPage onNotify={notify} />;
      case "hotspots":
        return <HotspotsPage refreshKey={refreshKey} />;
      case "models":
        return <ModelsPage refreshKey={refreshKey} />;
      case "dataset":
        return <DatasetPage onNotify={notify} />;
      default:
        return <HomePage onNavigate={setActivePage} refreshKey={refreshKey} />;
    }
  };

  return (
    <div className="flex min-h-screen bg-[#F5F7FA] dark:bg-[#0B0D14] text-[#111827] dark:text-[#EEF0F5] transition-colors duration-150">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        health={health}
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />
      <div className="flex flex-1 flex-col min-w-0">
        <TopBar
          group={meta.group}
          title={meta.title}
          subtitle={meta.subtitle}
          onMenuClick={() => setMobileOpen(true)}
          onRefresh={handleRefresh}
        />
        <main className="flex-1 p-4 sm:p-5 lg:p-6 max-w-7xl mx-auto w-full">{renderPage()}</main>
      </div>
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <MainContent />
    </ThemeProvider>
  );
}
