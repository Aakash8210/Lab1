import React, { useEffect, useState } from "react";
import { Activity, BrainCircuit, GitCompare, Layers } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../services/api";
import { useTheme } from "../context/ThemeContext";
import { KpiCard } from "../components/KpiCard";
import { ChartCard } from "../components/ChartCard";
import { ErrorState, LoadingState } from "../components/StateViews";

export function ModelsPage({ refreshKey }) {
  const { isDark } = useTheme();
  const [perf, setPerf] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    setError("");
    api
      .getModelPerformance()
      .then(setPerf)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [refreshKey]);

  if (loading) return <LoadingState message="Loading model evaluation metrics..." />;
  if (error) return <ErrorState message={error} />;

  const xgbClf = perf.classification.xgboost;
  const rfClf = perf.classification.random_forest;
  const spdXgb = perf.regression.avg_speed_kmph.xgboost;
  const spdRf = perf.regression.avg_speed_kmph.random_forest;
  const ttXgb = perf.regression.travel_time_min.xgboost;
  const ttRf = perf.regression.travel_time_min.random_forest;

  return (
    <div className="space-y-6">
      {/* Model Overview KPI row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="XGBoost accuracy"
          value={`${(xgbClf.accuracy * 100).toFixed(2)}%`}
          subtitle={`Weighted F1: ${(xgbClf.f1_weighted * 100).toFixed(2)}%`}
          icon={BrainCircuit}
        />
        <KpiCard
          title="Random Forest accuracy"
          value={`${(rfClf.accuracy * 100).toFixed(2)}%`}
          subtitle={`Weighted F1: ${(rfClf.f1_weighted * 100).toFixed(2)}%`}
          icon={GitCompare}
        />
        <KpiCard
          title="Speed regression R²"
          value={spdXgb.r2}
          subtitle={`MAE: ${spdXgb.mae} km/h · RMSE: ${spdXgb.rmse}`}
          icon={Activity}
        />
        <KpiCard
          title="Travel time regression R²"
          value={ttXgb.r2}
          subtitle={`MAE: ${ttXgb.mae} min · RMSE: ${ttXgb.rmse}`}
          icon={Layers}
        />
      </div>

      {/* Chronological Split Protocol */}
      <div className="rounded-xl border border-slate-200/80 dark:border-white/8 bg-white dark:bg-[#11141C] p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-white/6 pb-3">
          <div>
            <h2 className="text-[14px] font-medium text-slate-900 dark:text-[#EEF0F5]">
              Chronological evaluation protocol
            </h2>
            <p className="text-[12px] text-slate-500 dark:text-[#7A8296]">
              Temporal split preventing lookahead leakage across 84,960 corridor observations
            </p>
          </div>
          <span className="rounded bg-slate-100 dark:bg-[#1A1E28] border border-slate-200/70 dark:border-white/8 px-2 py-0.5 text-[11px] font-mono text-slate-600 dark:text-[#A3A9B8]">
            {perf.feature_count} engineered features
          </span>
        </div>

        <div className="mt-3.5 grid gap-3 sm:grid-cols-3 text-[12px] font-mono">
          <div className="rounded-lg border border-slate-100 dark:border-white/6 bg-slate-50/50 dark:bg-[#1A1E28]/40 p-3">
            <span className="text-slate-500 dark:text-[#7A8296]">Training split (70%)</span>
            <div className="mt-1 text-[17px] font-medium text-slate-900 dark:text-[#EEF0F5] tabular-nums">
              {perf.split_info.train_rows.toLocaleString()} rows
            </div>
            <div className="text-[11px] text-slate-400 dark:text-[#7A8296] mt-0.5">{perf.split_info.train_period}</div>
          </div>

          <div className="rounded-lg border border-slate-100 dark:border-white/6 bg-slate-50/50 dark:bg-[#1A1E28]/40 p-3">
            <span className="text-slate-500 dark:text-[#7A8296]">Validation split (15%)</span>
            <div className="mt-1 text-[17px] font-medium text-slate-900 dark:text-[#EEF0F5] tabular-nums">
              {perf.split_info.val_rows.toLocaleString()} rows
            </div>
            <div className="text-[11px] text-slate-400 dark:text-[#7A8296] mt-0.5">{perf.split_info.val_period}</div>
          </div>

          <div className="rounded-lg border border-[#2563EB]/20 bg-[#2563EB]/5 p-3">
            <span className="text-[#2563EB] dark:text-[#3B82F6] font-medium">Holdout test split (15%)</span>
            <div className="mt-1 text-[17px] font-medium text-slate-900 dark:text-[#EEF0F5] tabular-nums">
              {perf.split_info.test_rows.toLocaleString()} rows
            </div>
            <div className="text-[11px] text-slate-400 dark:text-[#7A8296] mt-0.5">{perf.split_info.test_period}</div>
          </div>
        </div>
      </div>

      {/* Classification Comparison + Confusion Matrix */}
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard
          title="Classification performance"
          subtitle="Multi-class congestion metrics on unseen holdout test split"
        >
          <table className="w-full text-left text-[12px] font-mono">
            <thead className="border-b border-slate-100 dark:border-white/6 text-slate-500 dark:text-[#7A8296]">
              <tr>
                <th className="py-2 font-medium font-sans">Metric</th>
                <th className="py-2 font-medium text-[#2563EB] dark:text-[#3B82F6]">XGBoost</th>
                <th className="py-2 font-medium">Random Forest</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/4">
              <tr>
                <td className="py-2 font-sans text-slate-800 dark:text-[#EEF0F5]">Accuracy</td>
                <td className="py-2 font-medium text-[#2563EB] dark:text-[#3B82F6] tabular-nums">{(xgbClf.accuracy * 100).toFixed(2)}%</td>
                <td className="py-2 tabular-nums text-slate-600 dark:text-[#A3A9B8]">{(rfClf.accuracy * 100).toFixed(2)}%</td>
              </tr>
              <tr>
                <td className="py-2 font-sans text-slate-800 dark:text-[#EEF0F5]">Precision (weighted)</td>
                <td className="py-2 tabular-nums text-slate-900 dark:text-[#EEF0F5]">{(xgbClf.precision_weighted * 100).toFixed(2)}%</td>
                <td className="py-2 tabular-nums text-slate-600 dark:text-[#A3A9B8]">{(rfClf.precision_weighted * 100).toFixed(2)}%</td>
              </tr>
              <tr>
                <td className="py-2 font-sans text-slate-800 dark:text-[#EEF0F5]">Recall (weighted)</td>
                <td className="py-2 tabular-nums text-slate-900 dark:text-[#EEF0F5]">{(xgbClf.recall_weighted * 100).toFixed(2)}%</td>
                <td className="py-2 tabular-nums text-slate-600 dark:text-[#A3A9B8]">{(rfClf.recall_weighted * 100).toFixed(2)}%</td>
              </tr>
              <tr>
                <td className="py-2 font-sans text-slate-800 dark:text-[#EEF0F5]">F1 score (weighted)</td>
                <td className="py-2 font-medium text-slate-900 dark:text-[#EEF0F5] tabular-nums">{(xgbClf.f1_weighted * 100).toFixed(2)}%</td>
                <td className="py-2 tabular-nums text-slate-600 dark:text-[#A3A9B8]">{(rfClf.f1_weighted * 100).toFixed(2)}%</td>
              </tr>
              <tr>
                <td className="py-2 font-sans text-slate-800 dark:text-[#EEF0F5]">F1 score (macro)</td>
                <td className="py-2 tabular-nums text-slate-900 dark:text-[#EEF0F5]">{(xgbClf.f1_macro * 100).toFixed(2)}%</td>
                <td className="py-2 tabular-nums text-slate-600 dark:text-[#A3A9B8]">{(rfClf.f1_macro * 100).toFixed(2)}%</td>
              </tr>
            </tbody>
          </table>
        </ChartCard>

        <ChartCard
          title="XGBoost confusion matrix"
          subtitle="Prediction counts on unseen chronological test split"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-center text-[12px] border-collapse font-mono">
              <thead>
                <tr className="border-b border-slate-100 dark:border-white/6 text-slate-500 dark:text-[#7A8296]">
                  <th className="p-2 text-left font-sans font-medium">Actual \ Predicted</th>
                  {xgbClf.confusion_matrix.labels.map((lbl) => (
                    <th key={lbl} className="p-2 font-medium">{lbl}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/4">
                {xgbClf.confusion_matrix.matrix.map((row, rIdx) => (
                  <tr key={rIdx}>
                    <td className="p-2 text-left font-sans font-medium text-slate-800 dark:text-[#EEF0F5]">
                      {xgbClf.confusion_matrix.labels[rIdx]}
                    </td>
                    {row.map((val, cIdx) => (
                      <td
                        key={cIdx}
                        className={`p-2 tabular-nums ${
                          rIdx === cIdx
                            ? "bg-[#2563EB]/10 font-medium text-[#2563EB] dark:text-[#3B82F6]"
                            : "text-slate-400 dark:text-[#7A8296]"
                        }`}
                      >
                        {val}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>
      </div>

      {/* Regression Models Comparison */}
      <ChartCard
        title="Speed & travel time regression"
        subtitle="Continuous prediction of corridor speeds and delays"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12px] font-mono">
            <thead className="border-b border-slate-100 dark:border-white/6 text-slate-500 dark:text-[#7A8296]">
              <tr>
                <th className="py-2 font-medium font-sans">Target metric</th>
                <th className="py-2 font-medium font-sans">Model</th>
                <th className="py-2 font-medium">MAE</th>
                <th className="py-2 font-medium">RMSE</th>
                <th className="py-2 font-medium">R² score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/4">
              <tr>
                <td className="py-2.5 font-sans font-medium text-slate-900 dark:text-[#EEF0F5]" rowSpan={2}>
                  Average vehicle speed (km/h)
                </td>
                <td className="py-2.5 font-sans text-[#2563EB] dark:text-[#3B82F6] font-medium">XGBoost Regressor</td>
                <td className="py-2.5 tabular-nums">{spdXgb.mae} km/h</td>
                <td className="py-2.5 tabular-nums">{spdXgb.rmse}</td>
                <td className="py-2.5 tabular-nums font-medium text-[#2563EB] dark:text-[#3B82F6]">{spdXgb.r2}</td>
              </tr>
              <tr>
                <td className="py-2.5 font-sans text-slate-600 dark:text-[#A3A9B8]">Random Forest Regressor</td>
                <td className="py-2.5 tabular-nums text-slate-600 dark:text-[#A3A9B8]">{spdRf.mae} km/h</td>
                <td className="py-2.5 tabular-nums text-slate-600 dark:text-[#A3A9B8]">{spdRf.rmse}</td>
                <td className="py-2.5 tabular-nums text-slate-600 dark:text-[#A3A9B8]">{spdRf.r2}</td>
              </tr>
              <tr>
                <td className="py-2.5 font-sans font-medium text-slate-900 dark:text-[#EEF0F5]" rowSpan={2}>
                  Corridor travel time (minutes)
                </td>
                <td className="py-2.5 font-sans text-[#2563EB] dark:text-[#3B82F6] font-medium">XGBoost Regressor</td>
                <td className="py-2.5 tabular-nums">{ttXgb.mae} min</td>
                <td className="py-2.5 tabular-nums">{ttXgb.rmse}</td>
                <td className="py-2.5 tabular-nums font-medium text-[#2563EB] dark:text-[#3B82F6]">{ttXgb.r2}</td>
              </tr>
              <tr>
                <td className="py-2.5 font-sans text-slate-600 dark:text-[#A3A9B8]">Random Forest Regressor</td>
                <td className="py-2.5 tabular-nums text-slate-600 dark:text-[#A3A9B8]">{ttRf.mae} min</td>
                <td className="py-2.5 tabular-nums text-slate-600 dark:text-[#A3A9B8]">{ttRf.rmse}</td>
                <td className="py-2.5 tabular-nums text-slate-600 dark:text-[#A3A9B8]">{ttRf.r2}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  );
}
