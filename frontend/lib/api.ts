import { OptimizationParameters, OptimizationResponse } from "@/lib/types";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "/api/proxy";

function toQueryString(parameters: OptimizationParameters): string {
  const searchParams = new URLSearchParams();
  Object.entries(parameters).forEach(([key, value]) => {
    searchParams.set(key, String(value));
  });
  return searchParams.toString();
}

export async function fetchScenario(
  parameters?: OptimizationParameters,
): Promise<OptimizationResponse> {
  const query = parameters ? `?${toQueryString(parameters)}` : "";
  const response = await fetch(`${API_BASE}/demo${query}`, {
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(await extractError(response));
  }
  return (await response.json()) as OptimizationResponse;
}

async function extractError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { detail?: string };
    return data.detail ?? `Request failed with status ${response.status}`;
  } catch {
    return `Request failed with status ${response.status}`;
  }
}
