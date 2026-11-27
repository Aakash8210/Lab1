#!/bin/bash

# Kill any existing processes on ports 8000 and 5173
echo "Checking ports 8000 and 5173..."
lsof -ti:8000 | xargs kill -9 2>/dev/null || true
lsof -ti:5173 | xargs kill -9 2>/dev/null || true

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_ROOT"

echo "Starting Backend API on http://localhost:8000 ..."
./backend/.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload --app-dir backend &
BACKEND_PID=$!

echo "Starting Frontend on http://localhost:5173 ..."
cd "$PROJECT_ROOT/frontend"
npm run dev &
FRONTEND_PID=$!

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit" SIGINT SIGTERM

echo ""
echo "=========================================================="
echo " Smart City Traffic Predictor — Bengaluru is Running!"
echo " - Frontend App: http://localhost:5173"
echo " - Backend API:  http://localhost:8000"
echo " - API Docs:     http://localhost:8000/docs"
echo " Press Ctrl+C in this terminal to stop both servers."
echo "=========================================================="
echo ""

wait
