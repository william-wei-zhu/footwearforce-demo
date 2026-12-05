import snapshot from "@/lib/insights.snapshot.json";
import { accessToken } from "@/lib/agentforce";

// The numbers for the Insights page, read from Salesforce through one read-only Apex endpoint
// (salesforce/.../classes/FF_Insights.cls). An answer is kept for a few seconds so a burst of
// visitors costs one Salesforce call. If Salesforce cannot be reached, the saved copy is shown
// and the page says so.

export type Purchase = { d: string; ch: "web" | "store"; id: string; p: string; size: string | null; price: number; city: string | null; ret: string | null };
export type Person = { id: string; name: string; tier: string; points: number; city: string; items: Purchase[] };
export type Insights = {
  generatedAt: string;
  data360: boolean;
  unified: number;
  totals: { loyalty: number; web: number; store: number; returns: number; tooSmall: number };
  overlap: Record<string, number>;
  quarters: { q: string; web: number; store: number }[];
  small: { name: string; units: number; small: number }[];
  tiers: Record<string, { members: number; spend: number }>;
  people: Person[];
  exchanges: { count: number; recent: { number: string; who: string; product: string; fromSize: number; toSize: number; shipping: string; fee: number; at: string }[] };
  /** Orders the assistant placed in the chat. Missing in copies saved before ordering existed. */
  orders?: { count: number; recent: { number: string; who: string; product: string; size: number | string | null; quantity: number; total: number; at: string }[] };
};

const KEEP_MS = 15_000;
let kept: { at: number; data: Insights } | null = null;

async function fetchLive(): Promise<Insights> {
  const { SF_INSTANCE_URL, SF_CLIENT_ID, SF_CLIENT_SECRET } = process.env;
  if (!SF_INSTANCE_URL || !SF_CLIENT_ID || !SF_CLIENT_SECRET) throw new Error("Salesforce is not connected");
  const config = { instanceUrl: SF_INSTANCE_URL.replace(/\/+$/, ""), clientId: SF_CLIENT_ID, clientSecret: SF_CLIENT_SECRET };
  for (const fresh of [false, true]) {
    const res = await fetch(`${config.instanceUrl}/services/apexrest/ff/insights`, {
      headers: { accept: "application/json", authorization: `Bearer ${await accessToken(config, fresh)}` },
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
    if (res.ok) {
      const data = (await res.json()) as Insights;
      // Without Data 360 the matching numbers are missing, which would draw a misleading page.
      if (!data.data360 || !data.unified) throw new Error("Data 360 did not answer");
      return data;
    }
    if (res.status !== 401 || fresh) throw new Error(`Insights endpoint ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }
  throw new Error("unauthorized");
}

export async function loadInsights(): Promise<{ data: Insights; live: boolean }> {
  if (kept && Date.now() - kept.at < KEEP_MS) return { data: kept.data, live: true };
  try {
    const data = await fetchLive();
    kept = { at: Date.now(), data };
    return { data, live: true };
  } catch (e) {
    console.error("insights: showing the saved copy", e instanceof Error ? e.message : e);
    return { data: snapshot as Insights, live: false };
  }
}
