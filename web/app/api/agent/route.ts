import { cleanMessage, createDailyBudget, createLimiter, trustedClientIp } from "@/lib/rate-limit";
import { isShopperKey } from "@/lib/shoppers";

// The storefront's only server endpoint: it passes a shopper's message to the Agentforce agent.
// Checks run cheapest first, and the daily budget is spent only right before the agent is called.

const perIp = createLimiter(12, 60_000);
const daily = createDailyBudget(Number(process.env.AGENT_DAILY_CAP ?? 400));

const json = (status: number, body: Record<string, unknown>) => Response.json(body, { status });

function agentConfig() {
  const { SF_INSTANCE_URL, SF_CLIENT_ID, SF_CLIENT_SECRET, SF_AGENT_ID } = process.env;
  if (!SF_INSTANCE_URL || !SF_CLIENT_ID || !SF_CLIENT_SECRET || !SF_AGENT_ID) return null;
  return { SF_INSTANCE_URL, SF_CLIENT_ID, SF_CLIENT_SECRET, SF_AGENT_ID };
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json(400, { code: "invalid" });
  }
  const { message, shopper } = (body ?? {}) as { message?: unknown; shopper?: unknown };
  const text = cleanMessage(message);
  if (!text || !isShopperKey(shopper)) return json(400, { code: "invalid" });

  if (!perIp.take(trustedClientIp(request.headers), Date.now())) return json(429, { code: "slow_down" });

  const config = agentConfig();
  if (!config) return json(503, { code: "not_connected" });

  if (!daily.spend(Date.now())) return json(429, { code: "busy" });

  // The Agentforce call is added once the agent exists in the Salesforce org.
  return json(503, { code: "not_connected" });
}
