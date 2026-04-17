from __future__ import annotations

import math
from dataclasses import dataclass
from io import BytesIO
from typing import Any

import pandas as pd


REQUIRED_STATION_COLUMNS = {"Station", "Lon", "Lat"}
REQUIRED_ATM_COLUMNS = {"ATM_ID", "Lon", "Lat"}
REQUIRED_SUPERMARKET_COLUMNS = {"Supermarket", "Lon", "Lat"}
STANDARD_WORKBOOK_SHEETS = {"Stations", "ATMs", "Supermarkets"}
RUN2_WORKBOOK_SHEETS = {
    "MRT_Demand_Data_Final",
    "J (ATM sites) - DBS",
    "K(supermarket",
    "MRT_ATM",
    "MRT_SUP",
    "ATM&COST",
}


@dataclass
class WorkbookData:
    stations: pd.DataFrame
    atms: pd.DataFrame
    supermarkets: pd.DataFrame
    distances_mrt_atm: pd.DataFrame
    distances_mrt_sup: pd.DataFrame


def meters_per_deg(lat_deg: float) -> tuple[float, float]:
    """Approximate degree-to-meter conversion for small geographies."""
    m_per_deg_lat = 111_132.0
    m_per_deg_lon = 111_320.0 * math.cos(math.radians(lat_deg))
    return m_per_deg_lon, m_per_deg_lat


def distance_meters(lon1: float, lat1: float, lon2: float, lat2: float) -> float:
    m_lon, m_lat = meters_per_deg((lat1 + lat2) / 2.0)
    dx = (lon2 - lon1) * m_lon
    dy = (lat2 - lat1) * m_lat
    return math.hypot(dx, dy)


def normalize_stations(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    _validate_columns(df, REQUIRED_STATION_COLUMNS, "Stations")
    df["Station"] = df["Station"].astype(str)
    df["Lon"] = df["Lon"].astype(float)
    df["Lat"] = df["Lat"].astype(float)
    if "Ridership" not in df.columns:
        df["Ridership"] = 1_000
    df["Ridership"] = df["Ridership"].fillna(1_000).astype(int)
    if "Alpha" not in df.columns:
        max_ridership = max(int(df["Ridership"].max()), 1)
        df["Alpha"] = df["Ridership"] / max_ridership
    df["Alpha"] = df["Alpha"].fillna(1.0).astype(float)
    return df


def normalize_atms(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    _validate_columns(df, REQUIRED_ATM_COLUMNS, "ATMs")
    df["ATM_ID"] = df["ATM_ID"].astype(str)
    df["Lon"] = df["Lon"].astype(float)
    df["Lat"] = df["Lat"].astype(float)
    if "ATM_Annual_OPEX" not in df.columns:
        if "ATM_Annual_OPEX (LSL)" in df.columns:
            df["ATM_Annual_OPEX"] = df["ATM_Annual_OPEX (LSL)"]
        else:
            df["ATM_Annual_OPEX"] = 7_000.0
    df["ATM_Annual_OPEX"] = df["ATM_Annual_OPEX"].fillna(7_000.0).astype(float)
    return df


def normalize_supermarkets(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    _validate_columns(df, REQUIRED_SUPERMARKET_COLUMNS, "Supermarkets")
    df["Supermarket"] = df["Supermarket"].astype(str)
    df["Lon"] = df["Lon"].astype(float)
    df["Lat"] = df["Lat"].astype(float)
    if "Supermarket_Annual_OPEX" not in df.columns:
        df["Supermarket_Annual_OPEX"] = 700.0
    df["Supermarket_Annual_OPEX"] = df["Supermarket_Annual_OPEX"].fillna(700.0).astype(float)
    return df


def compute_distance_table(
    left_df: pd.DataFrame,
    right_df: pd.DataFrame,
    left_id_col: str,
    right_id_col: str,
) -> pd.DataFrame:
    rows: list[dict[str, Any]] = []
    for _, left_row in left_df.iterrows():
        for _, right_row in right_df.iterrows():
            rows.append(
                {
                    left_id_col: str(left_row[left_id_col]),
                    right_id_col: str(right_row[right_id_col]),
                    "Distance_m": distance_meters(
                        float(left_row["Lon"]),
                        float(left_row["Lat"]),
                        float(right_row["Lon"]),
                        float(right_row["Lat"]),
                    ),
                }
            )
    return pd.DataFrame(rows)


def load_workbook_from_bytes(content: bytes) -> WorkbookData:
    workbook = pd.ExcelFile(BytesIO(content))
    return load_workbook_from_excel(workbook)


def load_workbook_from_excel(workbook: pd.ExcelFile) -> WorkbookData:
    available_sheets = set(workbook.sheet_names)

    if STANDARD_WORKBOOK_SHEETS.issubset(available_sheets):
        return _load_standard_workbook(workbook, available_sheets)

    if RUN2_WORKBOOK_SHEETS.issubset(available_sheets):
        return _load_run2_workbook(workbook)

    raise ValueError(
        "Workbook format not recognized. Expected either the standard ATM workbook "
        "sheets or the run2 DATA.xlsx sheets."
    )


def _load_standard_workbook(workbook: pd.ExcelFile, available_sheets: set[str]) -> WorkbookData:
    stations = normalize_stations(pd.read_excel(workbook, sheet_name="Stations"))
    atms = normalize_atms(pd.read_excel(workbook, sheet_name="ATMs"))
    supermarkets = normalize_supermarkets(pd.read_excel(workbook, sheet_name="Supermarkets"))

    if "Distance_MRT_ATM" in available_sheets:
        distances_mrt_atm = pd.read_excel(workbook, sheet_name="Distance_MRT_ATM")
    else:
        distances_mrt_atm = compute_distance_table(stations, atms, "Station", "ATM_ID")

    if "Distance_MRT_SUP" in available_sheets:
        distances_mrt_sup = pd.read_excel(workbook, sheet_name="Distance_MRT_SUP")
    else:
        distances_mrt_sup = compute_distance_table(stations, supermarkets, "Station", "Supermarket")

    return WorkbookData(
        stations=stations,
        atms=atms,
        supermarkets=supermarkets,
        distances_mrt_atm=distances_mrt_atm,
        distances_mrt_sup=distances_mrt_sup,
    )


def _load_run2_workbook(workbook: pd.ExcelFile) -> WorkbookData:
    stations_raw = pd.read_excel(workbook, sheet_name="MRT_Demand_Data_Final")
    stations = normalize_stations(
        stations_raw.rename(
            columns={
                "M_Name": "Station",
                "Longitude": "Lon",
                "Latitude": "Lat",
                "R_m": "Ridership",
                "alpha_m": "Alpha",
            }
        )[["Station", "Lon", "Lat", "Ridership", "Alpha"]].dropna(subset=["Station", "Lon", "Lat"])
    )

    atms_raw = pd.read_excel(workbook, sheet_name="J (ATM sites) - DBS")
    atms_prepared = atms_raw.rename(
        columns={"J_Name": "ATM_ID", "Longitude": "Lon", "Latitude": "Lat"}
    )[["ATM_ID", "Lon", "Lat"]].dropna(subset=["ATM_ID", "Lon", "Lat"])
    atms_prepared["ATM_Annual_OPEX (LSL)"] = 30_000.0
    atms = normalize_atms(atms_prepared)

    supermarkets_raw = pd.read_excel(workbook, sheet_name="K(supermarket")
    supermarkets_prepared = supermarkets_raw.rename(
        columns={"Name": "Supermarket", "Longitude": "Lon", "Latitude": "Lat"}
    )[["Supermarket", "Lon", "Lat"]].dropna(subset=["Supermarket", "Lon", "Lat"])
    supermarkets_prepared["Supermarket_Annual_OPEX"] = 60_000.0
    supermarkets = normalize_supermarkets(supermarkets_prepared)

    distances_mrt_atm = pd.read_excel(workbook, sheet_name="MRT_ATM").rename(
        columns={"MRT_Station": "Station", "ATM_Site": "ATM_ID"}
    )[["Station", "ATM_ID", "Distance_m"]].dropna(subset=["Station", "ATM_ID", "Distance_m"])
    distances_mrt_sup = pd.read_excel(workbook, sheet_name="MRT_SUP").rename(
        columns={"MRT_Station": "Station", "Supermarket_Site": "Supermarket"}
    )[["Station", "Supermarket", "Distance_m"]].dropna(subset=["Station", "Supermarket", "Distance_m"])

    distances_mrt_atm["Station"] = distances_mrt_atm["Station"].astype(str)
    distances_mrt_atm["ATM_ID"] = distances_mrt_atm["ATM_ID"].astype(str)
    distances_mrt_atm["Distance_m"] = distances_mrt_atm["Distance_m"].astype(float)
    distances_mrt_sup["Station"] = distances_mrt_sup["Station"].astype(str)
    distances_mrt_sup["Supermarket"] = distances_mrt_sup["Supermarket"].astype(str)
    distances_mrt_sup["Distance_m"] = distances_mrt_sup["Distance_m"].astype(float)

    return WorkbookData(
        stations=stations,
        atms=atms,
        supermarkets=supermarkets,
        distances_mrt_atm=distances_mrt_atm,
        distances_mrt_sup=distances_mrt_sup,
    )


def build_demo_workbook() -> WorkbookData:
    stations = normalize_stations(
        pd.DataFrame(
            [
                {"Station": "Jurong East", "Lon": 103.7427, "Lat": 1.3331, "Ridership": 74000, "Alpha": 1.0},
                {"Station": "Buona Vista", "Lon": 103.7903, "Lat": 1.3073, "Ridership": 51000, "Alpha": 0.82},
                {"Station": "Orchard", "Lon": 103.8329, "Lat": 1.3039, "Ridership": 69000, "Alpha": 0.94},
                {"Station": "City Hall", "Lon": 103.8520, "Lat": 1.2932, "Ridership": 82000, "Alpha": 1.1},
                {"Station": "Paya Lebar", "Lon": 103.8920, "Lat": 1.3181, "Ridership": 47000, "Alpha": 0.78},
                {"Station": "Tampines", "Lon": 103.9451, "Lat": 1.3547, "Ridership": 62000, "Alpha": 0.9},
            ]
        )
    )

    atms = normalize_atms(
        pd.DataFrame(
            [
                {"ATM_ID": "ATM-01", "Lon": 103.7420, "Lat": 1.3342, "ATM_Annual_OPEX (LSL)": 8200},
                {"ATM_ID": "ATM-02", "Lon": 103.7909, "Lat": 1.3062, "ATM_Annual_OPEX (LSL)": 7100},
                {"ATM_ID": "ATM-03", "Lon": 103.8342, "Lat": 1.3048, "ATM_Annual_OPEX (LSL)": 9500},
                {"ATM_ID": "ATM-04", "Lon": 103.8512, "Lat": 1.2920, "ATM_Annual_OPEX (LSL)": 8800},
                {"ATM_ID": "ATM-05", "Lon": 103.9441, "Lat": 1.3541, "ATM_Annual_OPEX (LSL)": 7600},
            ]
        )
    )

    supermarkets = normalize_supermarkets(
        pd.DataFrame(
            [
                {"Supermarket": "FairPrice Westgate", "Lon": 103.7442, "Lat": 1.3348, "Supermarket_Annual_OPEX": 1200},
                {"Supermarket": "Cold Storage One-North", "Lon": 103.7870, "Lat": 1.2992, "Supermarket_Annual_OPEX": 1400},
                {"Supermarket": "Don Don Donki Orchard", "Lon": 103.8366, "Lat": 1.3023, "Supermarket_Annual_OPEX": 1700},
                {"Supermarket": "Giant Paya Lebar", "Lon": 103.8932, "Lat": 1.3172, "Supermarket_Annual_OPEX": 1300},
                {"Supermarket": "NTUC Tampines Mall", "Lon": 103.9457, "Lat": 1.3538, "Supermarket_Annual_OPEX": 1350},
            ]
        )
    )

    return WorkbookData(
        stations=stations,
        atms=atms,
        supermarkets=supermarkets,
        distances_mrt_atm=compute_distance_table(stations, atms, "Station", "ATM_ID"),
        distances_mrt_sup=compute_distance_table(stations, supermarkets, "Station", "Supermarket"),
    )


def _validate_columns(df: pd.DataFrame, required: set[str], sheet_name: str) -> None:
    if not required.issubset(df.columns):
        missing = ", ".join(sorted(required - set(df.columns)))
        raise ValueError(f"{sheet_name} sheet is missing required columns: {missing}")
