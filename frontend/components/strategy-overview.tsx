import { OptimizationResponse } from "@/lib/types";

type StrategyOverviewProps = {
  result: OptimizationResponse | null;
};

function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

export function StrategyOverview({ result }: StrategyOverviewProps) {
  if (!result) {
    return null;
  }

  const { summary } = result;
  const atmShare =
    summary.annual_opex_total > 0 ? summary.atm_opex_total / summary.annual_opex_total : 0;
  const supermarketShare =
    summary.annual_opex_total > 0
      ? summary.supermarket_opex_total / summary.annual_opex_total
      : 0;

  const posture =
    summary.contracted_supermarkets > 0
      ? "Hybrid service model"
      : summary.removed_atms > 0
        ? "Lean ATM footprint"
        : "Legacy estate preserved";

  return (
    <section className="story-grid">
      <article className="story-card gradient-gold">
        <span className="eyebrow">Strategy posture</span>
        <h3>{posture}</h3>
        <p>
          The current run applies a hard {Math.round(summary.service_radius_m)} m service
          rule, keeps {summary.kept_atms} ATMs open, activates{" "}
          {summary.contracted_supermarkets} supermarket nodes, and serves{" "}
          {summary.stations_served} of {summary.stations_total} MRT stations.
        </p>
      </article>

      <article className="story-card">
        <span className="eyebrow">Annual OPEX stack</span>
        <h3>{Math.round(summary.annual_opex_total).toLocaleString()} SGD</h3>
        <div className="stack-meter">
          <div className="stack-fill blue-fill" style={{ width: formatPercent(atmShare) }} />
          <div
            className="stack-fill gold-fill"
            style={{ width: formatPercent(supermarketShare) }}
          />
        </div>
        <div className="stack-legend">
          <span>ATM OPEX {Math.round(summary.atm_opex_total).toLocaleString()} SGD</span>
          <span>
            Supermarket OPEX {Math.round(summary.supermarket_opex_total).toLocaleString()} SGD
          </span>
        </div>
      </article>

      <article className="story-card">
        <span className="eyebrow">Access readout</span>
        <h3>{Math.round(summary.average_assignment_distance_m)} m</h3>
        <p>
          Weighted access distance is{" "}
          {Math.round(summary.weighted_average_distance_m).toLocaleString()} m across served
          stations, while {summary.stations_not_served} stations remain outside the feasible
          service radius.
        </p>
      </article>
    </section>
  );
}
