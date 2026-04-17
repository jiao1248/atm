import { BeforeAfterMetric, KpiSummary } from "@/lib/types";

type KpiGridProps = {
  summary: KpiSummary | null;
  comparison: BeforeAfterMetric[];
};

type MetricCard = {
  label: string;
  value: string;
  accent?: string;
};

const emptyMetrics: MetricCard[] = [
  { label: "Annual OPEX", value: "--" },
  { label: "Kept ATMs", value: "--" },
  { label: "Partner sites", value: "--" },
  { label: "Stations served", value: "--" },
];

export function KpiGrid({ summary, comparison }: KpiGridProps) {
  const opexComparison = comparison.find((item) => item.label === "Annual OPEX");
  const metrics: MetricCard[] = summary
    ? [
        {
          label: "Annual OPEX",
          value: `${Math.round(summary.annual_opex_total).toLocaleString()} SGD`,
          accent: "gold",
        },
        { label: "Kept ATMs", value: summary.kept_atms.toString(), accent: "blue" },
        {
          label: "Partner sites",
          value: summary.contracted_supermarkets.toString(),
          accent: "green",
        },
        {
          label: "Stations served",
          value: `${summary.stations_served} / ${summary.stations_total}`,
          accent: "violet",
        },
      ]
    : emptyMetrics;

  return (
    <div className="kpi-grid">
      {metrics.map((metric) => (
        <article key={metric.label} className={`kpi-card ${metric.accent ?? ""}`}>
          <span>{metric.label}</span>
          <strong>{metric.value}</strong>
        </article>
      ))}
      <article className="kpi-card recommendation-card">
        <span>Consultant recommendation</span>
        <strong>
          {summary && opexComparison
            ? `Retain ${summary.kept_atms} ATMs, use ${summary.contracted_supermarkets} supermarket partners, serve ${summary.stations_served} MRT stations within ${Math.round(summary.service_radius_m)} m, and reduce annual OPEX by ${Math.round(opexComparison.baseline - opexComparison.optimized).toLocaleString()} SGD versus the current footprint.`
            : "Waiting for scenario output."}
        </strong>
      </article>
    </div>
  );
}
