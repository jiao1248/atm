# ATM Strategy Cockpit

This project turns the existing ATM optimization notebooks into a small full-stack application:

- `backend/`: FastAPI service that reads the Excel workbook, computes distances when needed, runs the PuLP model, and returns KPI + GeoJSON-style output.
- `frontend/`: Next.js dashboard for uploading a workbook, tuning parameters, and visualizing the optimized network on an interactive Singapore map.

## Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

The API starts on `http://127.0.0.1:8000`.

Key endpoints:

- `GET /api/health`
- `GET /api/demo`
- `POST /api/optimize`

Workbook sheets expected by the optimizer:

- `Stations`: `Station`, `Lon`, `Lat`, optional `Ridership`, `Alpha`
- `ATMs`: `ATM_ID`, `Lon`, `Lat`, optional `ATM_Annual_OPEX (LSL)`
- `Supermarkets`: `Supermarket`, `Lon`, `Lat`, optional `Supermarket_Annual_OPEX`
- Optional: `Distance_MRT_ATM`, `Distance_MRT_SUP`

If the distance sheets are missing, the backend computes them automatically using the same Singapore-scale approximation as the notebook.

Default data source behavior:

- If `ATM_DEFAULT_WORKBOOK` is set, the backend tries that workbook first.
- Otherwise it checks a few common local paths such as `~/Downloads/v2_augmented_inputs.xlsx` and `~/Downloads/augmented_inputs.xlsx`.
- If no workbook is found, it falls back to the built-in demo dataset.

## Frontend

```bash
cd frontend
npm install
npm run dev
```

The app starts on `http://127.0.0.1:3000`.

Set a custom API target if needed:

```bash
NEXT_PUBLIC_API_BASE=http://127.0.0.1:8000/api
```

## Real workbook flow

There are now two ways to work with actual data:

1. Automatic default workbook

```bash
export ATM_DEFAULT_WORKBOOK="/absolute/path/to/augmented_inputs.xlsx"
cd backend
source .venv/bin/activate
uvicorn app.main:app --reload
```

2. Direct upload from the UI

- Start the backend and frontend
- Open the dashboard
- Upload your workbook from the left-side control panel
- Run optimization and inspect the results on the interactive map

The map supports:

- Singapore basemap tiles
- ATM, MRT, and supermarket point layers
- Assignment lines
- Layer toggles
- Hover popups
- Click-to-select node inspection

## Suggested next steps

- Add scenario persistence so multiple optimization runs can be compared side by side.
- Add richer map controls such as corridor filters, ridership heat styling, and exportable snapshots.
- Move the workbook into a database-backed data model once the Excel phase is over.
