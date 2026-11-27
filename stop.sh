#!/bin/bash

echo "Stopping Smart City Traffic Predictor servers..."

# Kill processes on port 8000 (backend) and port 5173 (frontend)
lsof -ti:8000 | xargs kill -9 2>/dev/null && echo "✓ Stopped Backend on port 8000" || echo "• Backend was not running on port 8000"
lsof -ti:5173 | xargs kill -9 2>/dev/null && echo "✓ Stopped Frontend on port 5173" || echo "• Frontend was not running on port 5173"

echo "Done! All servers stopped."
