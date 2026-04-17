from __future__ import annotations

from collections import defaultdict
from typing import Any

import pulp as pl

from app.models import (
    AssignmentRecord,
    BeforeAfterMetric,
    FacilityPoint,
    KpiSummary,
    OptimizationParameters,
    OptimizationResponse,
)
from app.services.data_loader import WorkbookData


COLOR_MAP = {
    "station": "#f7fbff",
    "atm_active": "#1f77b4",
    "atm_inactive": "#7f8c9f",
    "supermarket_active": "#16a34a",
    "supermarket_candidate": "#b7e4c7",
    "assignment_atm": "#4f46e5",
    "assignment_supermarket": "#ea580c",
}


def optimize_network(
    workbook: WorkbookData,
    parameters: OptimizationParameters,
    scenario_name: str,
    data_source: str,
    source_kind: str,
) -> OptimizationResponse:
    stations_df = workbook.stations.copy()
    atms_df = workbook.atms.copy()
    supermarkets_df = workbook.supermarkets.copy()
    raw_d_atm_df = workbook.distances_mrt_atm.copy()
    raw_d_sup_df = workbook.distances_mrt_sup.copy()
    d_atm_df = raw_d_atm_df[raw_d_atm_df["Distance_m"] <= parameters.max_service_distance_m].copy()
    d_sup_df = raw_d_sup_df[raw_d_sup_df["Distance_m"] <= parameters.max_service_distance_m].copy()

    if parameters.allow_supermarkets:
        filtered_sup_df = d_sup_df
    else:
        filtered_sup_df = d_sup_df.iloc[0:0].copy()

    stations = {
        str(row["Station"]): {
            "label": str(row["Station"]),
            "lon": float(row["Lon"]),
            "lat": float(row["Lat"]),
            "ridership": int(row["Ridership"]),
            "alpha": float(row["Alpha"]),
        }
        for _, row in stations_df.iterrows()
    }
    atms = {
        str(row["ATM_ID"]): {
            "label": str(row["ATM_ID"]),
            "lon": float(row["Lon"]),
            "lat": float(row["Lat"]),
            "cost": float(parameters.atm_annual_opex),
            "capex": float(parameters.atm_capex_per_site),
        }
        for _, row in atms_df.iterrows()
    }
    supermarkets = {
        str(row["Supermarket"]): {
            "label": str(row["Supermarket"]),
            "lon": float(row["Lon"]),
            "lat": float(row["Lat"]),
            "cost": float(parameters.supermarket_annual_opex),
        }
        for _, row in supermarkets_df.iterrows()
    }

    d_atm = {
        (str(row["Station"]), str(row["ATM_ID"])): float(row["Distance_m"])
        for _, row in d_atm_df.iterrows()
    }
    d_sup = {
        (str(row["Station"]), str(row["Supermarket"])): float(row["Distance_m"])
        for _, row in filtered_sup_df.iterrows()
    }

    station_ids = list(stations.keys())
    atm_ids = list(atms.keys())
    supermarket_ids = list(supermarkets.keys()) if parameters.allow_supermarkets else []
    atm_edges = set(d_atm.keys())
    sup_edges = set(d_sup.keys())
    feasible_station_ids = sorted(
        {station_id for station_id, _ in atm_edges} | {station_id for station_id, _ in sup_edges}
    )
    if not feasible_station_ids:
        raise ValueError("No MRT stations have any feasible service node under the selected service radius.")

    model = pl.LpProblem("ATM_Network_Optimisation", pl.LpMinimize)

    x = {atm_id: pl.LpVariable(f"x_{atm_id}", 0, 1, cat="Binary") for atm_id in atm_ids}
    z = {sup_id: pl.LpVariable(f"z_{sup_id}", 0, 1, cat="Binary") for sup_id in supermarket_ids}
    y = {
        edge: pl.LpVariable(f"y_{edge[0]}_{edge[1]}", 0, 1, cat="Binary")
        for edge in atm_edges
    }
    s = {
        edge: pl.LpVariable(f"s_{edge[0]}_{edge[1]}", 0, 1, cat="Binary")
        for edge in sup_edges
    }

    infrastructure_cost = pl.lpSum(atms[atm_id]["cost"] * x[atm_id] for atm_id in atm_ids) + pl.lpSum(
        supermarkets[sup_id]["cost"] * z[sup_id] for sup_id in supermarket_ids
    )
    distance_penalty_cost = pl.lpSum(
        parameters.distance_weight * stations[station_id]["alpha"] * d_atm[(station_id, atm_id)] * y[(station_id, atm_id)]
        for station_id, atm_id in atm_edges
    ) + pl.lpSum(
        parameters.distance_weight * stations[station_id]["alpha"] * d_sup[(station_id, sup_id)] * s[(station_id, sup_id)]
        for station_id, sup_id in sup_edges
    )
    model += infrastructure_cost + distance_penalty_cost

    for station_id in feasible_station_ids:
        model += (
            pl.lpSum(y[(m, atm_id)] for m, atm_id in atm_edges if m == station_id)
            + pl.lpSum(s[(m, sup_id)] for m, sup_id in sup_edges if m == station_id)
            == 1
        )

    for station_id, atm_id in atm_edges:
        model += y[(station_id, atm_id)] <= x[atm_id]

    for station_id, sup_id in sup_edges:
        model += s[(station_id, sup_id)] <= z[sup_id]

    if parameters.force_retain_alpha3_atms:
        forced_retain_atms = _find_alpha3_station_atms(stations, atm_ids)
        for atm_id in forced_retain_atms:
            model += x[atm_id] == 1, f"Force_Retain_Alpha3_ATM_{atm_id}"

    model.solve(pl.PULP_CBC_CMD(msg=0))

    status = pl.LpStatus[model.status]
    if status != "Optimal":
        raise ValueError(f"Optimization failed with solver status: {status}")

    atm_decisions = {atm_id: int(pl.value(x[atm_id]) > 0.5) for atm_id in atm_ids}
    supermarket_decisions = {
        sup_id: int(pl.value(z[sup_id]) > 0.5) for sup_id in supermarket_ids
    }

    assignments: list[AssignmentRecord] = []
    assignment_count_by_target: dict[str, int] = defaultdict(int)
    for station_id, atm_id in atm_edges:
        if pl.value(y[(station_id, atm_id)]) > 0.5:
            assignments.append(
                _build_assignment_record(
                    stations,
                    station_id,
                    atms,
                    atm_id,
                    "atm",
                    d_atm[(station_id, atm_id)],
                    parameters.distance_weight,
                )
            )
            assignment_count_by_target[atm_id] += 1

    for station_id, sup_id in sup_edges:
        if pl.value(s[(station_id, sup_id)]) > 0.5:
            assignments.append(
                _build_assignment_record(
                    stations,
                    station_id,
                    supermarkets,
                    sup_id,
                    "supermarket",
                    d_sup[(station_id, sup_id)],
                    parameters.distance_weight,
                )
            )
            assignment_count_by_target[sup_id] += 1

    assignments.sort(key=lambda item: item.weighted_penalty, reverse=True)

    total_distance = sum(item.distance_m for item in assignments)
    total_weighted_distance = sum(item.distance_m * stations[item.station_id]["alpha"] for item in assignments)
    distance_penalty_value = float(pl.value(distance_penalty_cost))
    infrastructure_cost_value = float(pl.value(infrastructure_cost))
    kept_atm_count = sum(atm_decisions.values())
    contracted_supermarket_count = sum(supermarket_decisions.values())
    atm_opex_total = kept_atm_count * parameters.atm_annual_opex
    supermarket_opex_total = contracted_supermarket_count * parameters.supermarket_annual_opex
    summary = KpiSummary(
        total_cost=float(pl.value(model.objective)),
        infrastructure_cost=infrastructure_cost_value,
        distance_penalty_cost=distance_penalty_value,
        annual_opex_total=infrastructure_cost_value,
        atm_capex_total=kept_atm_count * parameters.atm_capex_per_site,
        atm_opex_total=atm_opex_total,
        supermarket_opex_total=supermarket_opex_total,
        kept_atms=kept_atm_count,
        removed_atms=len(atm_decisions) - kept_atm_count,
        contracted_supermarkets=contracted_supermarket_count,
        average_assignment_distance_m=total_distance / max(len(assignments), 1),
        weighted_average_distance_m=total_weighted_distance / max(len(assignments), 1),
        model_status=status,
        stations_total=len(station_ids),
        stations_served=len(feasible_station_ids),
        stations_not_served=len(station_ids) - len(feasible_station_ids),
        service_radius_m=parameters.max_service_distance_m,
    )

    baseline = _compute_baseline(stations, atms, raw_d_atm_df, parameters)
    comparison = [
        BeforeAfterMetric(
            label="Annual OPEX",
            baseline=baseline["annual_opex_total"],
            optimized=summary.annual_opex_total,
            unit="SGD",
        ),
        BeforeAfterMetric(
            label="ATM CAPEX",
            baseline=baseline["atm_capex_total"],
            optimized=summary.atm_capex_total,
            unit="SGD",
        ),
        BeforeAfterMetric(
            label="Stations served",
            baseline=baseline["stations_served"],
            optimized=summary.stations_served,
            unit="stations",
        ),
        BeforeAfterMetric(
            label="Stations not served",
            baseline=baseline["stations_not_served"],
            optimized=summary.stations_not_served,
            unit="stations",
        ),
        BeforeAfterMetric(
            label="Number of ATMs",
            baseline=baseline["kept_atms"],
            optimized=summary.kept_atms,
            unit="sites",
        ),
    ]

    facilities = _build_facilities(
        stations,
        atms,
        supermarkets,
        atm_decisions,
        supermarket_decisions,
    )
    geojson = _build_geojson(facilities, assignments)
    insights = _build_insights(summary, comparison, assignments, assignment_count_by_target)

    return OptimizationResponse(
        scenario_name=scenario_name,
        data_source=data_source,
        source_kind=source_kind,
        parameters=parameters,
        summary=summary,
        comparison=comparison,
        facilities=facilities,
        assignments=assignments,
        geojson=geojson,
        insights=insights,
    )


def _build_assignment_record(
    stations: dict[str, dict[str, Any]],
    station_id: str,
    targets: dict[str, dict[str, Any]],
    target_id: str,
    target_kind: str,
    distance_m: float,
    distance_weight: float,
) -> AssignmentRecord:
    station = stations[station_id]
    target = targets[target_id]
    return AssignmentRecord(
        station_id=station_id,
        station_label=station["label"],
        target_id=target_id,
        target_label=target["label"],
        target_kind=target_kind,
        distance_m=distance_m,
        weighted_penalty=distance_weight * station["alpha"] * distance_m,
        station_lon=station["lon"],
        station_lat=station["lat"],
        target_lon=target["lon"],
        target_lat=target["lat"],
    )


def _build_facilities(
    stations: dict[str, dict[str, Any]],
    atms: dict[str, dict[str, Any]],
    supermarkets: dict[str, dict[str, Any]],
    atm_decisions: dict[str, int],
    supermarket_decisions: dict[str, int],
) -> list[FacilityPoint]:
    facilities: list[FacilityPoint] = []
    for station_id, station in stations.items():
        facilities.append(
            FacilityPoint(
                id=station_id,
                label=station["label"],
                kind="station",
                lon=station["lon"],
                lat=station["lat"],
                status="active",
                ridership=station["ridership"],
                alpha=station["alpha"],
            )
        )
    for atm_id, atm in atms.items():
        facilities.append(
            FacilityPoint(
                id=atm_id,
                label=atm["label"],
                kind="atm",
                lon=atm["lon"],
                lat=atm["lat"],
                status="active" if atm_decisions.get(atm_id, 0) else "inactive",
                annual_cost=atm["cost"],
            )
        )
    for supermarket_id, supermarket in supermarkets.items():
        facilities.append(
            FacilityPoint(
                id=supermarket_id,
                label=supermarket["label"],
                kind="supermarket",
                lon=supermarket["lon"],
                lat=supermarket["lat"],
                status="active" if supermarket_decisions.get(supermarket_id, 0) else "candidate",
                annual_cost=supermarket["cost"],
            )
        )
    return facilities


def _build_geojson(
    facilities: list[FacilityPoint],
    assignments: list[AssignmentRecord],
) -> dict[str, Any]:
    features: list[dict[str, Any]] = []
    for facility in facilities:
        if facility.kind == "station":
            color = COLOR_MAP["station"]
        elif facility.kind == "atm":
            color = COLOR_MAP["atm_active"] if facility.status == "active" else COLOR_MAP["atm_inactive"]
        else:
            color = (
                COLOR_MAP["supermarket_active"]
                if facility.status == "active"
                else COLOR_MAP["supermarket_candidate"]
            )
        features.append(
            {
                "type": "Feature",
                "geometry": {"type": "Point", "coordinates": [facility.lon, facility.lat]},
                "properties": {
                    "id": facility.id,
                    "label": facility.label,
                    "kind": facility.kind,
                    "status": facility.status,
                    "marker-color": color,
                },
            }
        )

    for assignment in assignments:
        features.append(
            {
                "type": "Feature",
                "geometry": {
                    "type": "LineString",
                    "coordinates": [
                        [assignment.station_lon, assignment.station_lat],
                        [assignment.target_lon, assignment.target_lat],
                    ],
                },
                "properties": {
                    "station_id": assignment.station_id,
                    "target_id": assignment.target_id,
                    "distance_m": assignment.distance_m,
                    "target_kind": assignment.target_kind,
                    "stroke": (
                        COLOR_MAP["assignment_atm"]
                        if assignment.target_kind == "atm"
                        else COLOR_MAP["assignment_supermarket"]
                    ),
                },
            }
        )

    return {"type": "FeatureCollection", "features": features}


def _compute_baseline(
    stations: dict[str, dict[str, Any]],
    atms: dict[str, dict[str, Any]],
    d_atm_df,
    parameters: OptimizationParameters,
) -> dict[str, float]:
    baseline_edges = d_atm_df[d_atm_df["Distance_m"] <= parameters.max_service_distance_m]
    atm_cost = sum(atm["cost"] for atm in atms.values())
    total_distance = 0.0
    total_weighted = 0.0
    covered_station_count = 0
    for station_id in stations:
        station_rows = baseline_edges[baseline_edges["Station"] == station_id]
        if station_rows.empty:
            continue
        min_distance = float(station_rows["Distance_m"].min())
        covered_station_count += 1
        total_distance += min_distance
        total_weighted += min_distance * stations[station_id]["alpha"]

    if covered_station_count == 0:
        raise ValueError("No ATM baseline assignments were found in the workbook.")

    avg_distance = total_distance / covered_station_count
    weighted_avg_distance = total_weighted / covered_station_count
    return {
        "annual_opex_total": atm_cost,
        "atm_capex_total": len(atms) * parameters.atm_capex_per_site,
        "kept_atms": len(atms),
        "stations_served": covered_station_count,
        "stations_not_served": len(stations) - covered_station_count,
        "avg_distance_m": avg_distance,
        "weighted_avg_distance_m": weighted_avg_distance,
    }


def _build_insights(
    summary: KpiSummary,
    comparison: list[BeforeAfterMetric],
    assignments: list[AssignmentRecord],
    assignment_count_by_target: dict[str, int],
) -> list[str]:
    insights: list[str] = []
    cost_delta = comparison[0].baseline - comparison[0].optimized
    insights.append(
        f"Recommended run reduces annual OPEX by about {cost_delta:,.0f} SGD versus the full DBS ATM estate."
    )
    if summary.kept_atms > 0:
        insights.append(
            f"The optimized plan retains {summary.kept_atms} ATMs and activates {summary.contracted_supermarkets} supermarket partners."
        )
    insights.append(
        f"Under a {summary.service_radius_m:,.0f} m service rule, the network serves {summary.stations_served} MRT stations and leaves {summary.stations_not_served} outside the feasible radius."
    )
    if assignments:
        most_expensive = assignments[0]
        insights.append(
            f"The highest-penalty assignment is {most_expensive.station_label} to {most_expensive.target_label} at {most_expensive.distance_m:,.0f} m."
        )
    if assignment_count_by_target:
        busiest_target = max(assignment_count_by_target.items(), key=lambda item: item[1])
        insights.append(
            f"The busiest service point is {busiest_target[0]}, serving {busiest_target[1]} MRT catchments in the optimized plan."
        )
    return insights


def _find_alpha3_station_atms(
    stations: dict[str, dict[str, Any]],
    atm_ids: list[str],
) -> set[str]:
    alpha3_stations = [
        station_id
        for station_id, station in stations.items()
        if float(station.get("alpha", 0)) == 3.0
    ]
    forced_retain_atms: set[str] = set()

    for station_id in alpha3_stations:
        clean_station_name = str(station_id).replace(" ", "").upper()
        for atm_id in atm_ids:
            clean_atm_id = str(atm_id).replace("_", "").replace(" ", "").upper()
            if clean_station_name in clean_atm_id:
                forced_retain_atms.add(atm_id)

    return forced_retain_atms
