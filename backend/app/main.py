from __future__ import annotations

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from app.models import ErrorResponse, OptimizationParameters, OptimizationResponse
from app.services.data_loader import load_workbook_from_bytes
from app.services.data_sources import load_default_source
from app.services.optimizer import optimize_network


app = FastAPI(
    title="ATM Network Optimizer API",
    version="0.1.0",
    description="Backend service for ATM rationalization and cash access scenario planning.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def healthcheck() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/demo", response_model=OptimizationResponse, responses={400: {"model": ErrorResponse}})
def optimize_demo(
    distance_weight: float = 0.005,
    max_service_distance_m: float = 500.0,
    allow_supermarkets: bool = True,
    force_retain_alpha3_atms: bool = False,
    atm_annual_opex: float = 30_000.0,
    supermarket_annual_opex: float = 12_000.0,
    atm_capex_per_site: float = 5_000.0,
) -> OptimizationResponse:
    parameters = OptimizationParameters(
        distance_weight=distance_weight,
        max_service_distance_m=max_service_distance_m,
        allow_supermarkets=allow_supermarkets,
        force_retain_alpha3_atms=force_retain_alpha3_atms,
        atm_annual_opex=atm_annual_opex,
        supermarket_annual_opex=supermarket_annual_opex,
        atm_capex_per_site=atm_capex_per_site,
    )
    try:
        source = load_default_source()
        return optimize_network(
            source.workbook,
            parameters,
            scenario_name=source.scenario_name,
            data_source=source.data_source,
            source_kind=source.source_kind,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/optimize", response_model=OptimizationResponse, responses={400: {"model": ErrorResponse}})
async def optimize_uploaded_workbook(
    file: UploadFile = File(...),
    distance_weight: float = Form(0.005),
    max_service_distance_m: float = Form(500.0),
    allow_supermarkets: bool = Form(True),
    force_retain_alpha3_atms: bool = Form(False),
    atm_annual_opex: float = Form(30_000.0),
    supermarket_annual_opex: float = Form(12_000.0),
    atm_capex_per_site: float = Form(5_000.0),
) -> OptimizationResponse:
    if not file.filename or not file.filename.lower().endswith((".xlsx", ".xlsm", ".xls")):
        raise HTTPException(status_code=400, detail="Please upload an Excel workbook (.xlsx, .xlsm, .xls).")

    parameters = OptimizationParameters(
        distance_weight=distance_weight,
        max_service_distance_m=max_service_distance_m,
        allow_supermarkets=allow_supermarkets,
        force_retain_alpha3_atms=force_retain_alpha3_atms,
        atm_annual_opex=atm_annual_opex,
        supermarket_annual_opex=supermarket_annual_opex,
        atm_capex_per_site=atm_capex_per_site,
    )

    try:
        content = await file.read()
        workbook = load_workbook_from_bytes(content)
        scenario_name = file.filename.rsplit(".", 1)[0]
        return optimize_network(
            workbook,
            parameters,
            scenario_name=scenario_name,
            data_source=file.filename,
            source_kind="workbook",
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
