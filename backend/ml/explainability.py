"""
SHAP explainability module for XGBoost congestion classifier and regressors.
Computes global feature importance and individual prediction explanations.
"""

from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd
import shap

from ml.feature_engineering import FEATURE_DISPLAY_NAMES, MODEL_FEATURE_COLUMNS
from ml.preprocessing import CONGESTION_ORDER


def compute_global_shap_importance(
    xgb_clf: Any, X_sample: pd.DataFrame, max_samples: int = 500
) -> list[dict[str, Any]]:
    """Compute mean absolute SHAP values across classes for global feature importance."""
    if len(X_sample) > max_samples:
        X_sub = X_sample.sample(n=max_samples, random_state=42)
    else:
        X_sub = X_sample

    explainer = shap.TreeExplainer(xgb_clf)
    shap_values = explainer.shap_values(X_sub)

    # shap_values can be a 3D array (n_samples, n_features, n_classes) or list of 2D arrays
    if isinstance(shap_values, list):
        # list of (n_samples, n_features) per class
        mean_abs = np.mean([np.abs(sv).mean(axis=0) for sv in shap_values], axis=0)
    elif shap_values.ndim == 3:
        mean_abs = np.abs(shap_values).mean(axis=(0, 2))
    else:
        mean_abs = np.abs(shap_values).mean(axis=0)

    total = float(np.sum(mean_abs)) or 1.0
    items = []
    for idx, feat in enumerate(MODEL_FEATURE_COLUMNS):
        imp = float(mean_abs[idx])
        items.append(
            {
                "feature": feat,
                "display_name": FEATURE_DISPLAY_NAMES.get(feat, feat),
                "mean_abs_shap": round(imp, 5),
                "importance_pct": round(imp / total * 100.0, 2),
            }
        )
    items.sort(key=lambda x: x["mean_abs_shap"], reverse=True)
    return items


def explain_single_prediction(
    explainer: shap.TreeExplainer,
    X_row: pd.DataFrame,
    predicted_class_idx: int,
    top_k: int = 8,
) -> dict[str, Any]:
    """Explain a single congestion prediction using SHAP values for the predicted class."""
    shap_values = explainer.shap_values(X_row)

    if isinstance(shap_values, list):
        class_shap = np.asarray(shap_values[predicted_class_idx])[0]
    elif shap_values.ndim == 3:
        class_shap = shap_values[0, :, predicted_class_idx]
    else:
        class_shap = shap_values[0]

    row_vals = X_row.iloc[0]
    contributions = []
    for idx, feat in enumerate(MODEL_FEATURE_COLUMNS):
        sv = float(class_shap[idx])
        contributions.append(
            {
                "feature": feat,
                "display_name": FEATURE_DISPLAY_NAMES.get(feat, feat),
                "feature_value": round(float(row_vals[feat]), 3),
                "shap_value": round(sv, 4),
                "direction": "positive" if sv >= 0 else "negative",
            }
        )

    contributions.sort(key=lambda x: abs(x["shap_value"]), reverse=True)
    top_contributors = contributions[:top_k]

    predicted_label = CONGESTION_ORDER[predicted_class_idx]
    positive_drivers = [c for c in top_contributors if c["shap_value"] > 0][:3]
    negative_drivers = [c for c in top_contributors if c["shap_value"] < 0][:2]

    parts = []
    if positive_drivers:
        pos_str = ", ".join(
            f"{d['display_name']} ({d['feature_value']})" for d in positive_drivers
        )
        parts.append(f"pushed toward {predicted_label} by {pos_str}")
    if negative_drivers:
        neg_str = ", ".join(
            f"{d['display_name']} ({d['feature_value']})" for d in negative_drivers
        )
        parts.append(f"mitigated slightly by {neg_str}")

    if parts:
        summary = f"The model predicted {predicted_label} congestion, " + "; ".join(parts) + "."
    else:
        summary = f"The model predicted {predicted_label} congestion based on baseline route conditions."

    return {
        "predicted_class": predicted_label,
        "summary": summary,
        "top_contributions": top_contributors,
    }
