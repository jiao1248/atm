"use client";

import { useEffect, useState } from "react";

import { OptimizationParameters } from "@/lib/types";

type ControlPanelProps = {
  parameters: OptimizationParameters;
  isPending: boolean;
  onParametersChange: (parameters: OptimizationParameters) => void | Promise<void>;
};

const presets: Array<{
  label: string;
  description: string;
  values: Partial<OptimizationParameters>;
}> = [
  {
    label: "Balanced",
    description: "Default trade-off between opex reduction and commuter access.",
    values: {
      distance_weight: 0.005,
      max_service_distance_m: 500,
      allow_supermarkets: true,
      force_retain_alpha3_atms: false,
      atm_annual_opex: 30000,
      supermarket_annual_opex: 12000,
    },
  },
  {
    label: "Cost first",
    description: "Pushes harder on removing expensive ATMs and using lower-cost partners.",
    values: {
      distance_weight: 0.003,
      max_service_distance_m: 500,
      allow_supermarkets: true,
      force_retain_alpha3_atms: false,
      atm_annual_opex: 32000,
      supermarket_annual_opex: 10000,
    },
  },
  {
    label: "Service first",
    description: "Protects short walking distances even if more infrastructure stays open.",
    values: {
      distance_weight: 0.009,
      max_service_distance_m: 650,
      allow_supermarkets: true,
      force_retain_alpha3_atms: true,
      atm_annual_opex: 30000,
      supermarket_annual_opex: 12000,
    },
  },
];

export function ControlPanel({
  parameters,
  isPending,
  onParametersChange,
}: ControlPanelProps) {
  const [draft, setDraft] = useState<OptimizationParameters>(parameters);

  useEffect(() => {
    setDraft(parameters);
  }, [parameters]);

  function updateDraft<K extends keyof OptimizationParameters>(
    key: K,
    value: OptimizationParameters[K],
  ) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  async function applyPreset(values: Partial<OptimizationParameters>) {
    const next = { ...draft, ...values };
    setDraft(next);
    await onParametersChange(next);
  }

  async function runScenario() {
    await onParametersChange(draft);
  }

  return (
    <div className="control-stack">
      <div className="control-heading">
        <span className="eyebrow">Scenario controls</span>
        <h2>Executive scenario settings</h2>
        <p className="panel-copy">
          Adjust cost and service assumptions directly against the backend-approved DBS
          workbook. No local file handling is exposed in the presentation layer.
        </p>
      </div>

      <div className="upload-card">
        <strong>Data source</strong>
        <div className="upload-hint-list">
          <span>Workbook is loaded by the backend as the controlled source of truth.</span>
          <span>Scenario controls change assumptions, not the underlying DBS dataset.</span>
          <span>Use this panel to test board-level cost and coverage decisions.</span>
        </div>
      </div>

      <div className="section-title-row">
        <strong>Scenario presets</strong>
        <small>One click starting points</small>
      </div>

      <div className="preset-grid">
        {presets.map((preset) => (
          <button
            key={preset.label}
            type="button"
            className="preset-card"
            onClick={() => void applyPreset(preset.values)}
          >
            <strong>{preset.label}</strong>
            <span>{preset.description}</span>
          </button>
        ))}
      </div>

      <div className="section-title-row">
        <strong>Policy levers</strong>
        <small>Shape the cost versus access trade-off</small>
      </div>

      <label className="field">
        <span>Maximum service radius</span>
        <input
          type="range"
          min="100"
          max="1200"
          step="50"
          value={draft.max_service_distance_m}
          onChange={(event) =>
            updateDraft("max_service_distance_m", Number(event.target.value))
          }
        />
        <small>{Math.round(draft.max_service_distance_m)} m</small>
      </label>

      <label className="field">
        <span>Distance penalty weight</span>
        <input
          type="range"
          min="0"
          max="0.02"
          step="0.001"
          value={draft.distance_weight}
          onChange={(event) => updateDraft("distance_weight", Number(event.target.value))}
        />
        <small>{draft.distance_weight.toFixed(3)}</small>
      </label>

      <div className="constraint-group">
        <div className="section-title-row">
          <strong>Constraints</strong>
          <small>Binary policy choices</small>
        </div>
        <div className="field checkbox-field">
          <label>
            <input
              type="checkbox"
              checked={draft.allow_supermarkets}
              onChange={(event) => updateDraft("allow_supermarkets", event.target.checked)}
            />
            <span>Allow supermarket partnerships</span>
          </label>
        </div>
        <div className="field checkbox-field">
          <label>
            <input
              type="checkbox"
              checked={draft.force_retain_alpha3_atms}
              onChange={(event) =>
                updateDraft("force_retain_alpha3_atms", event.target.checked)
              }
            />
            <span>Force retain Alpha=3 core-area ATMs</span>
          </label>
        </div>
        <div className="constraint-note">
          <strong>Fixed model constraints</strong>
          <span>Only ATMs or supermarkets within the selected service radius can serve an MRT station.</span>
          <span>Every feasible MRT station is assigned to exactly one active ATM or contracted supermarket.</span>
          <span>Stations outside the feasible radius remain explicitly flagged as not served.</span>
          <span>The Alpha=3 option uses fuzzy station-name matching to retain associated core-area ATMs, matching the model_code notebook.</span>
        </div>
      </div>

      <div className="field-grid">
        <label className="field">
          <span>ATM annual OPEX</span>
          <input
            type="number"
            min="0"
            step="1000"
            value={draft.atm_annual_opex}
            onChange={(event) => updateDraft("atm_annual_opex", Number(event.target.value))}
          />
        </label>

        <label className="field">
          <span>Supermarket annual OPEX</span>
          <input
            type="number"
            min="0"
            step="1000"
            value={draft.supermarket_annual_opex}
            onChange={(event) => updateDraft("supermarket_annual_opex", Number(event.target.value))}
          />
        </label>

        <label className="field">
          <span>ATM CAPEX per site</span>
          <input
            type="number"
            min="0"
            step="500"
            value={draft.atm_capex_per_site}
            onChange={(event) => updateDraft("atm_capex_per_site", Number(event.target.value))}
          />
        </label>
      </div>

      <div className="scenario-note">
        <strong>Current framing</strong>
        <p>
          {draft.allow_supermarkets
            ? "The solver may substitute selected ATM coverage with supermarket partnerships where cost pressure justifies it."
            : "The solver is restricted to the existing ATM estate only."}
        </p>
      </div>

      <button type="button" className="primary-button" onClick={() => void runScenario()}>
        {isPending ? "Running optimization..." : "Run optimization"}
      </button>
    </div>
  );
}
