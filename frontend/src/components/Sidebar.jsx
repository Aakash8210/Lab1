import React from "react";
import {
  Activity,
  BarChart3,
  BrainCircuit,
  ChevronLeft,
  ChevronRight,
  Database,
  Flame,
  Home,
  MapPin,
  Moon,
  Navigation,
  Sun,
  X,
} from "lucide-react";
import { useTheme } from "../context/ThemeContext";

export const NAV_GROUPS = [
  {
    label: "Overview",
    items: [{ id: "home", label: "Overview", icon: Home }],
  },
  {
    label: "Intelligence",
    items: [
      { id: "dashboard", label: "Analytics dashboard", icon: BarChart3 },
      { id: "predict", label: "Traffic prediction", icon: BrainCircuit },
      { id: "map", label: "Historical traffic map", icon: MapPin },
      { id: "routes", label: "Route recommendation", icon: Navigation },
      { id: "hotspots", label: "Hotspot analysis", icon: Flame },
    ],
  },
  {
    label: "Model & data",
    items: [
      { id: "models", label: "Model performance", icon: Activity },
      { id: "dataset", label: "Dataset explorer", icon: Database },
    ],
  },
];

export function Sidebar({
  activePage,
  onNavigate,
  health,
  collapsed,
  setCollapsed,
  mobileOpen,
  setMobileOpen,
}) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col bg-[#F0F3F7] dark:bg-[#07080D] border-r border-slate-200/80 dark:border-white/8 text-slate-800 dark:text-[#EEF0F5] transition-[width] duration-150 lg:sticky lg:top-0 lg:h-screen ${
          collapsed ? "w-[68px]" : "w-60"
        } ${mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
        aria-label="Primary navigation"
      >
        {/* Brand row */}
        <div className="flex h-14 items-center justify-between border-b border-slate-200/80 dark:border-white/8 px-4">
          <button
            onClick={() => onNavigate("home")}
            className="flex items-center gap-2.5 text-left focus:outline-none"
            title="Bengaluru Traffic Congestion Predictor"
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-[#2563EB] text-[11px] font-medium text-white font-mono">
              BLR
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="truncate text-[13px] font-medium text-slate-900 dark:text-[#EEF0F5] leading-tight">
                  Traffic Predictor
                </div>
                <div className="truncate text-[11px] text-slate-500 dark:text-[#7A8296] font-mono">
                  Bengaluru · 60 nodes
                </div>
              </div>
            )}
          </button>
          <button
            onClick={() => setMobileOpen(false)}
            className="rounded p-1 text-slate-400 hover:bg-slate-200 dark:hover:bg-white/5 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation items */}
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              {!collapsed && (
                <div className="px-2 pb-1.5 text-[11px] font-medium text-slate-400 dark:text-[#7A8296]">
                  {group.label}
                </div>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activePage === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        onNavigate(item.id);
                        setMobileOpen(false);
                      }}
                      title={collapsed ? item.label : undefined}
                      className={`group relative flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
                        isActive
                          ? "bg-white dark:bg-[#1A1E28] text-slate-900 dark:text-[#EEF0F5] shadow-2xs"
                          : "text-slate-600 dark:text-[#A3A9B8] hover:bg-slate-200/50 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-[#EEF0F5]"
                      }`}
                    >
                      {isActive && (
                        <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-full bg-[#2563EB]" />
                      )}
                      <Icon
                        className={`h-4 w-4 shrink-0 stroke-[1.5] ${
                          isActive
                            ? "text-[#2563EB] dark:text-[#3B82F6]"
                            : "text-slate-400 dark:text-[#7A8296] group-hover:text-slate-600 dark:group-hover:text-[#A3A9B8]"
                        }`}
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Footer info & controls */}
        <div className="border-t border-slate-200/80 dark:border-white/8 p-3 space-y-2">
          {!collapsed && (
            <div className="rounded-lg bg-white/60 dark:bg-[#11141C] border border-slate-200/60 dark:border-white/6 px-2.5 py-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500 dark:text-[#7A8296]">Status</span>
                <span className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-[#A3A9B8]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                  Engine online
                </span>
              </div>
              <div className="mt-1 text-[11px] font-mono text-slate-400 dark:text-[#7A8296]">
                XGBoost holdout: 90.3%
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-1">
            <button
              onClick={toggleTheme}
              className="flex items-center gap-1.5 rounded-md p-1.5 text-xs text-slate-500 dark:text-[#A3A9B8] hover:bg-white/60 dark:hover:bg-[#1A1E28] transition-colors"
              title={isDark ? "Switch to light mode" : "Switch to dark mode"}
              aria-label="Toggle theme"
            >
              {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
              {!collapsed && (
                <span className="text-[12px]">{isDark ? "Light mode" : "Dark mode"}</span>
              )}
            </button>

            <button
              onClick={() => setCollapsed(!collapsed)}
              className="hidden lg:flex items-center justify-center rounded-md p-1.5 text-slate-400 dark:text-[#7A8296] hover:bg-white/60 dark:hover:bg-[#1A1E28] transition-colors"
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
