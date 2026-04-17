from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

import pandas as pd
from app.services.data_loader import WorkbookData, load_workbook_from_excel


@dataclass
class DefaultWorkbookSource:
    workbook: WorkbookData
    scenario_name: str
    data_source: str
    source_kind: str


def load_default_source() -> DefaultWorkbookSource:
    project_root = Path(__file__).resolve().parents[3]
    candidate_paths: list[Path] = [project_root / "DATA_Final.xlsx"]

    for path in candidate_paths:
        if path.exists():
            workbook = load_workbook_from_excel(pd.ExcelFile(path))
            return DefaultWorkbookSource(
                workbook=workbook,
                scenario_name=path.stem,
                data_source=str(path),
                source_kind="workbook",
            )

    raise ValueError(
        "Default workbook not found. Set ATM_DEFAULT_WORKBOOK or place "
        "'DATA_Final.xlsx' in the project root."
    )
