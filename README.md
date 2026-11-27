# Smart City Traffic Congestion Predictor — Bengaluru

**Tagline:** *From Reactive Traffic Monitoring to Predictive Intelligence.*

An end-to-end machine learning web application for analyzing historical Bengaluru traffic, predicting congestion severity, estimating speed and travel time, explaining predictions with SHAP, visualizing 60 Bengaluru junctions on an interactive map, and recommending optimal/alternative routes using Dijkstra's shortest-path algorithm.

---

## Architecture & Tech Stack

- **Frontend:** React 18, Vite, Tailwind CSS v4, Recharts, React Leaflet (OpenStreetMap), Lucide React
- **Backend:** Python 3.14, FastAPI, Pydantic v2, Uvicorn
- **Machine Learning & Explainability:** XGBoost (Classifier & Regressors), Random Forest (Baseline Classifier & Regressors), Scikit-learn, SHAP (`TreeExplainer`), Joblib
- **Routing:** Dijkstra's Shortest-Path Algorithm on a 60-node, 3,540-edge directed Bengaluru road graph built from the dataset

---

## Dataset Summary & Preprocessing

- **Source:** `abhayyy aa.csv` (copied to `backend/data/traffic_data.csv`)
- **Dimensions:** 84,960 rows × 28 columns (`2026-01-05 07:00` to `2026-02-01 22:00`, 60 Bengaluru locations, 3,540 directed corridors)
- **Data Cleaning:**
  - Removed 0 duplicate rows; verified 0 null values.
  - Cleaned 1 mixed-type blank value (`' '`) in `is_weekend_or_holiday` by deriving from `day_of_week`.
  - **Geographic Coordinates Note:** The raw CSV does not contain `latitude` or `longitude` columns. For the Leaflet map, reference Bengaluru locality coordinates are mapped to the 60 named junctions and explicitly disclosed in the UI.
- **Chronological Split (Leak-Free):**
  - Train: 59,303 rows | Validation: 12,532 rows | Test: 13,125 rows

---

## Model Performance (Chronological Holdout Test Set)

| Task | Model | Key Metrics |
| :--- | :--- | :--- |
| **Congestion Classification** (Low / Moderate / High / Severe) | **XGBoost Classifier** | Accuracy: **90.25%**, Weighted F1: **90.26%** |
| **Congestion Classification** (Baseline) | **Random Forest Classifier** | Accuracy: **90.28%**, Weighted F1: **90.30%** |
| **Average Speed Regression** (`avg_speed_kmph`) | **XGBoost Regressor** | MAE: **1.06 km/h**, RMSE: **1.32 km/h**, R²: **0.9745** |
| **Average Speed Regression** (Baseline) | **Random Forest Regressor** | MAE: **1.09 km/h**, RMSE: **1.38 km/h**, R²: **0.9725** |
| **Travel Time Regression** (`travel_time_min`) | **XGBoost Regressor** | MAE: **2.59 min**, RMSE: **4.52 min**, R²: **0.9669** |
| **Travel Time Regression** (Baseline) | **Random Forest Regressor** | MAE: **2.35 min**, RMSE: **4.40 min**, R²: **0.9686** |

---

## Running Locally

### 1. Backend Setup & Model Training

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# (macOS only, if OpenMP is not installed)
brew install libomp

# Optional: re-run training & evaluation (pre-trained joblib models are already saved in backend/saved_models/)
python ml/train_models.py

# Start FastAPI server
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

FastAPI Swagger docs will be available at `http://127.0.0.1:8000/docs`.

### 2. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.
