from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field


class OptimizationParameters(BaseModel):
    distance_weight: float = Field(default=0.005, ge=0.0, le=100.0)
    max_service_distance_m: float = Field(default=500.0, ge=0.0)
    allow_supermarkets: bool = True
    force_retain_alpha3_atms: bool = False
    atm_annual_opex: float = Field(default=30_000.0, ge=0.0)
    supermarket_annual_opex: float = Field(default=12_000.0, ge=0.0)
    atm_capex_per_site: float = Field(default=5_000.0, ge=0.0)


class FacilityPoint(BaseModel):
    id: str
    label: str
    kind: Literal["station", "atm", "supermarket"]
    lon: float
    lat: float
    status: Literal["active", "inactive", "candidate"]
    annual_cost: float = 0.0
    ridership: int | None = None
    alpha: float | None = None


class AssignmentRecord(BaseModel):
    station_id: str
    station_label: str
    target_id: str
    target_label: str
    target_kind: Literal["atm", "supermarket"]
    distance_m: float
    weighted_penalty: float
    station_lon: float
    station_lat: float
    target_lon: float
    target_lat: float


class KpiSummary(BaseModel):
    total_cost: float
    infrastructure_cost: float
    distance_penalty_cost: float
    annual_opex_total: float
    atm_capex_total: float
    atm_opex_total: float
    supermarket_opex_total: float
    kept_atms: int
    removed_atms: int
    contracted_supermarkets: int
    average_assignment_distance_m: float
    weighted_average_distance_m: float
    model_status: str
    stations_total: int
    stations_served: int
    stations_not_served: int
    service_radius_m: float


class BeforeAfterMetric(BaseModel):
    label: str
    baseline: float
    optimized: float
    unit: str


class OptimizationResponse(BaseModel):
    scenario_name: str
    data_source: str
    source_kind: Literal["demo", "workbook"]
    parameters: OptimizationParameters
    summary: KpiSummary
    comparison: list[BeforeAfterMetric]
    facilities: list[FacilityPoint]
    assignments: list[AssignmentRecord]
    geojson: dict[str, Any]
    insights: list[str]


class ErrorResponse(BaseModel):
    detail: str
