"use client";

import { useDeferredValue, useEffect, useState, useTransition } from "react";

import { AssignmentTable } from "@/components/assignment-table";
import { fetchScenario } from "@/lib/api";
import { OptimizationParameters, OptimizationResponse } from "@/lib/types";
import { ControlPanel } from "@/components/control-panel";
import { InsightPanel } from "@/components/insight-panel";
import { KpiGrid } from "@/components/kpi-grid";
import { NetworkView } from "@/components/network-view";
import { ScenarioComparison } from "@/components/scenario-comparison";
import { StrategyOverview } from "@/components/strategy-overview";

const defaultParameters: OptimizationParameters = {
  distance_weight: 0.005,
  max_service_distance_m: 500,
  allow_supermarkets: true,
  force_retain_alpha3_atms: false,
  atm_annual_opex: 30000,
  supermarket_annual_opex: 12000,
  atm_capex_per_site: 5000,
};

export function Dashboard() {
  const [parameters, setParameters] = useState<OptimizationParameters>(defaultParameters);
  const [result, setResult] = useState<OptimizationResponse | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const deferredResult = useDeferredValue(result);

  useEffect(() => {
    startTransition(async () => {
      try {
        setError(null);
        const demo = await fetchScenario();
        setParameters(demo.parameters);
        setResult(demo);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Failed to load demo scenario.");
      }
    });
  }, []);

  const selectedFacility =
    deferredResult?.facilities.find((facility) => facility.id === selectedNodeId) ?? null;
  const selectedAssignments = deferredResult?.assignments.filter(
    (assignment) =>
      assignment.station_id === selectedNodeId ||
      assignment.target_id === selectedNodeId,
  );

  async function runScenario(nextParameters: OptimizationParameters) {
    setParameters(nextParameters);
    setSelectedNodeId(null);
    setError(null);
    startTransition(async () => {
      try {
        const nextResult = await fetchScenario(nextParameters);
        setResult(nextResult);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Failed to run optimization.");
      }
    });
  }

  const activeResult = deferredResult ?? result;

  return (
    <main className="page-shell">
      <section className="hero-panel">
        <div className="hero-copy-block">
          <span className="eyebrow">5107 Data Analytics in Banking</span>
          <h1>EVIAN | ATM Operational Cost Optimization</h1>
          <p className="hero-copy">
            Consultant-facing interface for discussing how DBS can lower ATM operating cost
            while preserving acceptable cash access through retained ATMs and selected
            supermarket partners.
          </p>
        </div>
      </section>

      <section className="dashboard-grid">
        <aside className="panel panel-sticky">
          <ControlPanel
            parameters={parameters}
            isPending={isPending}
            onParametersChange={runScenario}
          />
        </aside>

        <section className="main-column">
          {error ? <div className="error-banner">{error}</div> : null}
          <KpiGrid
            summary={activeResult?.summary ?? null}
            comparison={activeResult?.comparison ?? []}
          />
          <StrategyOverview result={activeResult} />
          <div className="panel">
            <div className="section-heading">
              <div>
                <span className="eyebrow">Interactive network view</span>
                <h2>{activeResult?.scenario_name ?? "Loading scenario..."}</h2>
              </div>
              <p className="section-copy">
                Click a station, ATM, or supermarket to inspect assignments and cost
                implications.
              </p>
            </div>
            <NetworkView
              facilities={activeResult?.facilities ?? []}
              assignments={activeResult?.assignments ?? []}
              selectedNodeId={selectedNodeId}
              onSelectNode={setSelectedNodeId}
            />
          </div>
          <AssignmentTable assignments={activeResult?.assignments ?? []} />
          <ScenarioComparison comparison={activeResult?.comparison ?? []} />
        </section>

        <aside className="panel side-column">
          <InsightPanel
            result={activeResult}
            selectedFacility={selectedFacility}
            selectedAssignments={selectedAssignments ?? []}
          />
        </aside>
      </section>
    </main>
  );
}
