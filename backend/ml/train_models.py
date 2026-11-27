"""
Model training and evaluation script for Bengaluru Smart City Traffic Congestion Predictor.
Trains:
1. XGBoost Classifier (congestion_level: Low, Moderate, High, Severe)
2. Random Forest Classifier (baseline comparison)
3. XGBoost Regressor (avg_speed_kmph)
4. XGBoost Regressor (travel_time_min)
5. Random Forest Regressors (baseline comparison for avg_speed_kmph and travel_time_min)

Evaluates all models on the identical chronological test split and saves artifacts via joblib.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

import joblib
import numpy as np
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    mean_absolute_error,
    precision_score,
    r2_score,
    recall_score,
    root_mean_squared_error,
)
from xgboost import XGBClassifier, XGBRegressor

# Ensure backend/ is on sys.path when executed directly
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from ml.explainability import compute_global_shap_importance
from ml.feature_engineering import (
    MODEL_FEATURE_COLUMNS,
    fit_historical_stats,
    transform_features,
)
from ml.preprocessing import CONGESTION_ORDER, load_and_clean_data, time_based_split


def evaluate_classifier(name: str, model: Any, X_test: Any, y_test: Any) -> dict[str, Any]:
    y_pred = model.predict(X_test)
    cm = confusion_matrix(y_test, y_pred, labels=[0, 1, 2, 3])
    report = classification_report(
        y_test, y_pred, labels=[0, 1, 2, 3], target_names=CONGESTION_ORDER, output_dict=True, zero_division=0
    )
    return {
        "model": name,
        "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
        "precision_weighted": round(float(precision_score(y_test, y_pred, average="weighted", zero_division=0)), 4),
        "recall_weighted": round(float(recall_score(y_test, y_pred, average="weighted", zero_division=0)), 4),
        "f1_weighted": round(float(f1_score(y_test, y_pred, average="weighted", zero_division=0)), 4),
        "f1_macro": round(float(f1_score(y_test, y_pred, average="macro", zero_division=0)), 4),
        "confusion_matrix": {
            "labels": CONGESTION_ORDER,
            "matrix": cm.tolist(),
        },
        "per_class": {
            label: {
                "precision": round(float(report[label]["precision"]), 4),
                "recall": round(float(report[label]["recall"]), 4),
                "f1_score": round(float(report[label]["f1-score"]), 4),
                "support": int(report[label]["support"]),
            }
            for label in CONGESTION_ORDER
        },
    }


def evaluate_regressor(name: str, target: str, model: Any, X_test: Any, y_test: Any) -> dict[str, Any]:
    y_pred = model.predict(X_test)
    return {
        "model": name,
        "target": target,
        "mae": round(float(mean_absolute_error(y_test, y_pred)), 4),
        "rmse": round(float(root_mean_squared_error(y_test, y_pred)), 4),
        "r2": round(float(r2_score(y_test, y_pred)), 4),
    }


def main() -> None:
    data_path = BACKEND_DIR / "data" / "traffic_data.csv"
    saved_dir = BACKEND_DIR / "saved_models"
    saved_dir.mkdir(parents=True, exist_ok=True)

    print("1. Loading and cleaning dataset...")
    df, quality_report = load_and_clean_data(data_path)
    with open(saved_dir / "preprocessing_report.json", "w") as f:
        json.dump(quality_report, f, indent=2)

    print("2. Creating chronological train/val/test split...")
    train_df, val_df, test_df, split_info = time_based_split(df)
    print(f"   Split sizes -> train: {len(train_df)}, val: {len(val_df)}, test: {len(test_df)}")

    print("3. Fitting historical stats on training split and transforming features...")
    hist_stats = fit_historical_stats(train_df)
    X_train = transform_features(train_df, hist_stats)
    X_val = transform_features(val_df, hist_stats)
    X_test = transform_features(test_df, hist_stats)

    y_train_clf = train_df["congestion_target"].values
    y_val_clf = val_df["congestion_target"].values
    y_test_clf = test_df["congestion_target"].values

    y_train_spd = train_df["avg_speed_kmph"].values
    y_val_spd = val_df["avg_speed_kmph"].values
    y_test_spd = test_df["avg_speed_kmph"].values

    y_train_tt = train_df["travel_time_min"].values
    y_val_tt = val_df["travel_time_min"].values
    y_test_tt = test_df["travel_time_min"].values

    print("4. Training XGBoost Classifier...")
    xgb_clf = XGBClassifier(
        n_estimators=250,
        max_depth=6,
        learning_rate=0.08,
        subsample=0.85,
        colsample_bytree=0.85,
        objective="multi:softprob",
        num_class=4,
        eval_metric="mlogloss",
        random_state=42,
        n_jobs=-1,
        early_stopping_rounds=20,
    )
    xgb_clf.fit(X_train, y_train_clf, eval_set=[(X_val, y_val_clf)], verbose=False)

    print("5. Training Random Forest Classifier (baseline)...")
    rf_clf = RandomForestClassifier(
        n_estimators=120,
        max_depth=16,
        min_samples_leaf=3,
        random_state=42,
        n_jobs=-1,
    )
    rf_clf.fit(X_train, y_train_clf)

    print("6. Training XGBoost Regressors (avg_speed_kmph & travel_time_min)...")
    xgb_reg_speed = XGBRegressor(
        n_estimators=250,
        max_depth=6,
        learning_rate=0.08,
        subsample=0.85,
        colsample_bytree=0.85,
        random_state=42,
        n_jobs=-1,
        early_stopping_rounds=20,
    )
    xgb_reg_speed.fit(X_train, y_train_spd, eval_set=[(X_val, y_val_spd)], verbose=False)

    xgb_reg_time = XGBRegressor(
        n_estimators=250,
        max_depth=6,
        learning_rate=0.08,
        subsample=0.85,
        colsample_bytree=0.85,
        random_state=42,
        n_jobs=-1,
        early_stopping_rounds=20,
    )
    xgb_reg_time.fit(X_train, y_train_tt, eval_set=[(X_val, y_val_tt)], verbose=False)

    print("7. Training Random Forest Regressors (baseline)...")
    rf_reg_speed = RandomForestRegressor(
        n_estimators=100,
        max_depth=16,
        min_samples_leaf=3,
        random_state=42,
        n_jobs=-1,
    )
    rf_reg_speed.fit(X_train, y_train_spd)

    rf_reg_time = RandomForestRegressor(
        n_estimators=100,
        max_depth=16,
        min_samples_leaf=3,
        random_state=42,
        n_jobs=-1,
    )
    rf_reg_time.fit(X_train, y_train_tt)

    print("8. Evaluating all models on chronological test split...")
    clf_xgb_eval = evaluate_classifier("XGBoost Classifier", xgb_clf, X_test, y_test_clf)
    clf_rf_eval = evaluate_classifier("Random Forest Classifier", rf_clf, X_test, y_test_clf)

    reg_xgb_spd_eval = evaluate_regressor("XGBoost Regressor", "avg_speed_kmph", xgb_reg_speed, X_test, y_test_spd)
    reg_rf_spd_eval = evaluate_regressor("Random Forest Regressor", "avg_speed_kmph", rf_reg_speed, X_test, y_test_spd)

    reg_xgb_tt_eval = evaluate_regressor("XGBoost Regressor", "travel_time_min", xgb_reg_time, X_test, y_test_tt)
    reg_rf_tt_eval = evaluate_regressor("Random Forest Regressor", "travel_time_min", rf_reg_time, X_test, y_test_tt)

    print("9. Computing global SHAP feature importance...")
    global_shap = compute_global_shap_importance(xgb_clf, X_test, max_samples=500)

    # Sample actual vs predicted for chart visualization (up to 200 points from test set)
    sample_idx = np.linspace(0, len(X_test) - 1, min(150, len(X_test)), dtype=int)
    pred_spd_sample = xgb_reg_speed.predict(X_test.iloc[sample_idx])
    pred_tt_sample = xgb_reg_time.predict(X_test.iloc[sample_idx])
    actual_vs_predicted = [
        {
            "index": int(i),
            "route_id": str(test_df.iloc[idx]["route_id"]),
            "origin": str(test_df.iloc[idx]["origin"]),
            "destination": str(test_df.iloc[idx]["destination"]),
            "actual_speed": round(float(y_test_spd[idx]), 2),
            "predicted_speed": round(float(pred_spd_sample[i]), 2),
            "actual_travel_time": round(float(y_test_tt[idx]), 2),
            "predicted_travel_time": round(float(pred_tt_sample[i]), 2),
        }
        for i, idx in enumerate(sample_idx)
    ]

    evaluation_report = {
        "split_info": split_info,
        "feature_count": len(MODEL_FEATURE_COLUMNS),
        "features": MODEL_FEATURE_COLUMNS,
        "classification": {
            "xgboost": clf_xgb_eval,
            "random_forest": clf_rf_eval,
        },
        "regression": {
            "avg_speed_kmph": {
                "xgboost": reg_xgb_spd_eval,
                "random_forest": reg_rf_spd_eval,
            },
            "travel_time_min": {
                "xgboost": reg_xgb_tt_eval,
                "random_forest": reg_rf_tt_eval,
            },
        },
        "global_shap_importance": global_shap,
        "actual_vs_predicted_sample": actual_vs_predicted,
    }

    print("10. Saving models and reports via joblib...")
    joblib.dump(xgb_clf, saved_dir / "xgb_classifier.joblib")
    joblib.dump(rf_clf, saved_dir / "rf_classifier.joblib")
    joblib.dump(xgb_reg_speed, saved_dir / "xgb_reg_speed.joblib")
    joblib.dump(xgb_reg_time, saved_dir / "xgb_reg_time.joblib")
    joblib.dump(rf_reg_speed, saved_dir / "rf_reg_speed.joblib")
    joblib.dump(rf_reg_time, saved_dir / "rf_reg_time.joblib")
    joblib.dump(hist_stats, saved_dir / "hist_stats.joblib")

    with open(saved_dir / "evaluation_report.json", "w") as f:
        json.dump(evaluation_report, f, indent=2)

    print("\n=== TRAINING COMPLETE ===")
    print(f"XGBoost Classifier Accuracy: {clf_xgb_eval['accuracy']} | F1 (weighted): {clf_xgb_eval['f1_weighted']}")
    print(f"Random Forest Classifier Accuracy: {clf_rf_eval['accuracy']} | F1 (weighted): {clf_rf_eval['f1_weighted']}")
    print(f"XGBoost Speed Regressor -> MAE: {reg_xgb_spd_eval['mae']} | RMSE: {reg_xgb_spd_eval['rmse']} | R2: {reg_xgb_spd_eval['r2']}")
    print(f"RF Speed Regressor      -> MAE: {reg_rf_spd_eval['mae']} | RMSE: {reg_rf_spd_eval['rmse']} | R2: {reg_rf_spd_eval['r2']}")
    print(f"XGBoost Time Regressor  -> MAE: {reg_xgb_tt_eval['mae']} | RMSE: {reg_xgb_tt_eval['rmse']} | R2: {reg_xgb_tt_eval['r2']}")
    print(f"RF Time Regressor       -> MAE: {reg_rf_tt_eval['mae']} | RMSE: {reg_rf_tt_eval['rmse']} | R2: {reg_rf_tt_eval['r2']}")


if __name__ == "__main__":
    main()
