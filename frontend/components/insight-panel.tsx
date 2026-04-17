import { AssignmentRecord, FacilityPoint, OptimizationResponse } from "@/lib/types";

type InsightPanelProps = {
  result: OptimizationResponse | null;
  selectedFacility: FacilityPoint | null;
  selectedAssignments: AssignmentRecord[];
};

export function InsightPanel({
  result,
  selectedFacility,
  selectedAssignments,
}: InsightPanelProps) {
  const facilities = result?.facilities ?? [];
  const activeAtms = facilities.filter(
    (facility) => facility.kind === "atm" && facility.status === "active",
  ).length;

  return (
    <div className="insight-stack">
      <div className="control-heading">
        <span className="eyebrow">Explainability</span>
        <h2>Why this network?</h2>
        <p className="panel-copy">
          Every scenario should tell a story: where the service promise is strongest, where
          the compromises sit, and which nodes carry the most pressure.
        </p>
      </div>

      <div className="detail-card emphasis-card">
        <strong>Solver status</strong>
        <span>{result?.summary.model_status ?? "Loading..."}</span>
        <div className="micro-grid">
          <div>
            <small>Active ATMs</small>
            <strong>{activeAtms}</strong>
          </div>
          <div>
            <small>Stations served</small>
            <strong>{result?.summary.stations_served ?? "--"}</strong>
          </div>
          <div>
            <small>Not served</small>
            <strong>{result?.summary.stations_not_served ?? "--"}</strong>
          </div>
        </div>
      </div>

      <div className="detail-card">
        <strong>Selected node</strong>
        {selectedFacility ? (
          <>
            <span>{selectedFacility.label}</span>
            <small>
              {selectedFacility.kind} · {selectedFacility.status}
            </small>
            {selectedFacility.kind === "station" && selectedFacility.ridership ? (
              <small>Ridership: {selectedFacility.ridership.toLocaleString()}</small>
            ) : null}
            {selectedFacility.kind !== "station" ? (
              <small>Annual cost: {Math.round(selectedFacility.annual_cost).toLocaleString()} SGD</small>
            ) : null}
          </>
        ) : (
          <span>Select a node from the network map.</span>
        )}
      </div>

      <div className="detail-card">
        <strong>Scenario readout</strong>
        <div className="mini-bars">
          <div>
            <span>ATM OPEX share</span>
            <div className="mini-track">
              <div
                className="mini-fill blue-fill"
                style={{
                  width: `${
                    result?.summary.annual_opex_total
                      ? (result.summary.atm_opex_total / result.summary.annual_opex_total) * 100
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>
          <div>
            <span>Supermarket OPEX share</span>
            <div className="mini-track">
              <div
                className="mini-fill gold-fill"
                style={{
                  width: `${
                    result?.summary.annual_opex_total
                      ? (result.summary.supermarket_opex_total / result.summary.annual_opex_total) * 100
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="detail-card">
        <strong>Connected assignments</strong>
        {selectedAssignments.length ? (
          <ul className="plain-list">
            {selectedAssignments.slice(0, 6).map((assignment) => (
              <li key={`${assignment.station_id}-${assignment.target_id}`}>
                {assignment.station_label} → {assignment.target_label} ({Math.round(assignment.distance_m)} m)
              </li>
            ))}
          </ul>
        ) : (
          <span>No active assignment selected.</span>
        )}
      </div>

      <div className="detail-card">
        <strong>Scenario insights</strong>
        <ul className="plain-list">
          {(result?.insights ?? []).map((insight) => (
            <li key={insight}>{insight}</li>
          ))}
        </ul>
      </div>

      <div className="detail-card">
        <strong>Presentation cues</strong>
        <ul className="plain-list">
          <li>Use the hotspot table to explain which MRT stations absorb the biggest walking-distance trade-off.</li>
          <li>Use the map to show the 500 m service logic and where supermarkets replace isolated ATMs.</li>
          <li>Use the OPEX and served/not served cards to link the model directly to the report summary.</li>
        </ul>
      </div>
    </div>
  );
}
