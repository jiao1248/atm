import { BeforeAfterMetric } from "@/lib/types";

type ScenarioComparisonProps = {
  comparison: BeforeAfterMetric[];
};

export function ScenarioComparison({ comparison }: ScenarioComparisonProps) {
  return (
    <div className="panel">
      <div className="section-heading">
        <div>
          <span className="eyebrow">Before / after</span>
          <h2>Decision impact</h2>
        </div>
      </div>
      <div className="comparison-list">
        {comparison.map((item) => {
          const delta = item.baseline - item.optimized;
          const direction = delta >= 0 ? "improved" : "increased";
          return (
            <article key={item.label} className="comparison-card">
              <header>
                <strong>{item.label}</strong>
                <span>
                  {direction} by {Math.abs(delta).toFixed(0)} {item.unit}
                </span>
              </header>
              <div className="comparison-values">
                <div>
                  <small>Baseline</small>
                  <strong>
                    {item.baseline.toFixed(0)} {item.unit}
                  </strong>
                </div>
                <div>
                  <small>Optimized</small>
                  <strong>
                    {item.optimized.toFixed(0)} {item.unit}
                  </strong>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
