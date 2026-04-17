import { AssignmentRecord } from "@/lib/types";

type AssignmentTableProps = {
  assignments: AssignmentRecord[];
};

export function AssignmentTable({ assignments }: AssignmentTableProps) {
  const rows = assignments.slice(0, 8);
  const maxPenalty = Math.max(...rows.map((row) => row.weighted_penalty), 1);

  return (
    <section className="panel">
      <div className="section-heading">
        <div>
          <span className="eyebrow">Pressure points</span>
          <h2>Highest-impact assignments</h2>
        </div>
        <p className="section-copy">
          These are the station-to-service links carrying the largest weighted access penalty.
        </p>
      </div>

      <div className="assignment-table">
        <div className="assignment-header">
          <span>Station</span>
          <span>Assigned to</span>
          <span>Distance</span>
          <span>Penalty</span>
        </div>
        {rows.map((assignment) => (
          <div
            className="assignment-row"
            key={`${assignment.station_id}-${assignment.target_id}`}
          >
            <div>
              <strong>{assignment.station_label}</strong>
              <small>{assignment.target_kind === "atm" ? "ATM coverage" : "Partner coverage"}</small>
            </div>
            <div>
              <strong>{assignment.target_label}</strong>
              <small>{assignment.target_id}</small>
            </div>
            <div>
              <strong>{Math.round(assignment.distance_m)} m</strong>
              <div className="penalty-track">
                <div
                  className="penalty-fill"
                  style={{ width: `${(assignment.weighted_penalty / maxPenalty) * 100}%` }}
                />
              </div>
            </div>
            <div>
              <strong>{assignment.weighted_penalty.toFixed(1)}</strong>
              <small>weighted score</small>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
