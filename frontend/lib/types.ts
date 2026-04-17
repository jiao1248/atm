export type OptimizationParameters = {
  distance_weight: number;
  max_service_distance_m: number;
  allow_supermarkets: boolean;
  force_retain_alpha3_atms: boolean;
  atm_annual_opex: number;
  supermarket_annual_opex: number;
  atm_capex_per_site: number;
};

export type FacilityPoint = {
  id: string;
  label: string;
  kind: "station" | "atm" | "supermarket";
  lon: number;
  lat: number;
  status: "active" | "inactive" | "candidate";
  annual_cost: number;
  ridership?: number | null;
  alpha?: number | null;
};

export type AssignmentRecord = {
  station_id: string;
  station_label: string;
  target_id: string;
  target_label: string;
  target_kind: "atm" | "supermarket";
  distance_m: number;
  weighted_penalty: number;
  station_lon: number;
  station_lat: number;
  target_lon: number;
  target_lat: number;
};

export type KpiSummary = {
  total_cost: number;
  infrastructure_cost: number;
  distance_penalty_cost: number;
  annual_opex_total: number;
  atm_capex_total: number;
  atm_opex_total: number;
  supermarket_opex_total: number;
  kept_atms: number;
  removed_atms: number;
  contracted_supermarkets: number;
  average_assignment_distance_m: number;
  weighted_average_distance_m: number;
  model_status: string;
  stations_total: number;
  stations_served: number;
  stations_not_served: number;
  service_radius_m: number;
};

export type BeforeAfterMetric = {
  label: string;
  baseline: number;
  optimized: number;
  unit: string;
};

export type OptimizationResponse = {
  scenario_name: string;
  data_source: string;
  source_kind: "demo" | "workbook";
  parameters: OptimizationParameters;
  summary: KpiSummary;
  comparison: BeforeAfterMetric[];
  facilities: FacilityPoint[];
  assignments: AssignmentRecord[];
  geojson: Record<string, unknown>;
  insights: string[];
};
