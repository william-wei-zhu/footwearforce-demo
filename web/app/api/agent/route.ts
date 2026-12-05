import { cleanMessage, createDailyBudget, createLimiter, trustedClientIp } from "@/lib/rate-limit";
import { AgentError, sendMessage, startSession, takeTurn, type AgentConfig } from "@/lib/agentforce";
import { PRODUCTS, SHOE_SIZES } from "@/lib/products";
import { readTurn } from "@/lib/turn";
import { speechPass } from "@/lib/speech";
import { isShopperKey, shopperByKey } from "@/lib/shoppers";

// The storefront's only server endpoint: it passes a shopper's message to the Agentforce agent.
// Checks run cheapest first, and the daily budget is spent only right before the agent is called.

export const maxDuration = 60;

const perIp = createLimiter(12, 60_000);
const daily = createDailyBudget(Number(process.env.AGENT_DAILY_CAP ?? 400));

const json = (status: number, body: Record<string, unknown>) => Response.json(body, { status });

function agentConfig(): AgentConfig | null {
  const { SF_INSTANCE_URL, SF_CLIENT_ID, SF_CLIENT_SECRET, SF_AGENT_ID } = process.env;
  if (!SF_INSTANCE_URL || !SF_CLIENT_ID || !SF_CLIENT_SECRET || !SF_AGENT_ID) return null;
  return { instanceUrl: SF_INSTANCE_URL.replace(/\/+$/, ""), clientId: SF_CLIENT_ID, clientSecret: SF_CLIENT_SECRET, agentId: SF_AGENT_ID };
}

const SESSION_ID = /^[0-9a-f-]{36}$/i;

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json(400, { code: "invalid" });
  }
  const { message, shopper, sessionId, profile } = (body ?? {}) as { message?: unknown; shopper?: unknown; sessionId?: unknown; profile?: unknown };
  const text = cleanMessage(message);
  if (!text || !isShopperKey(shopper)) return json(400, { code: "invalid" });

  if (!perIp.take(trustedClientIp(request.headers), Date.now())) return json(429, { code: "slow_down" });

  const config = agentConfig();
  if (!config) return json(503, { code: "not_connected" });

  if (!daily.spend(Date.now())) return json(429, { code: "busy" });

  // The shopper's customer id comes from the server's own list, keyed by the persona, so the browser
  // cannot name an arbitrary customer.
  const customerId = shopperByKey(shopper).customer_id;
  // The demo's switch: with the unified profile off, the actions read website orders only. It is
  // fixed when a session starts, so the panel starts a new session whenever it is flipped.
  const profileMode = profile === "web_only" ? "web_only" : "unified";
  const known = typeof sessionId === "string" && SESSION_ID.test(sessionId) ? sessionId : null;
  try {
    let session = known ?? (await startSession(config, customerId, profileMode));
    // A fresh key for this message. The agent's actions note what they did under it, and it never
    // leaves the server.
    const turnKey = crypto.randomUUID();
    const started = Date.now();
    let reply: string;
    try {
      reply = await sendMessage(config, session, text, turnKey);
    } catch (e) {
      // A session the agent no longer knows (it timed out) is replaced once with a new one.
      if (!known || !(e instanceof AgentError) || e.status < 400 || e.status >= 500) throw e;
      session = await startSession(config, customerId, profileMode);
      reply = await sendMessage(config, session, text, turnKey);
    }
    const ms = Date.now() - started;
    // Cards and the list of steps come from what the actions really returned, not from the reply's words.
    const turn = readTurn(await takeTurn(config, turnKey), { products: PRODUCTS, sizes: SHOE_SIZES });
    // `speech` is a pass that lets the browser ask /api/say to read exactly this reply aloud.
    return json(200, { reply, sessionId: session, speech: speechPass(reply) ?? undefined, cards: turn.cards, steps: turn.steps, ms });
  } catch (e) {
    console.error("agent call failed", e instanceof Error ? e.message : e);
    return json(502, { code: "agent_error" });
  }
}
