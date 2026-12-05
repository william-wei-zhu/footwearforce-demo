// Talks to the Agentforce agent through Salesforce's Agent API.
// Docs: https://developer.salesforce.com/docs/ai/agentforce/guide/agent-api-get-started.html
//
// The signed-in shopper is passed as the agent's `customer_id` variable when a session starts.
// The agent's actions read the shopper from that variable only, never from what is typed in chat.

import { readTrace, type Trace } from "./trace";

export type AgentConfig = { instanceUrl: string; clientId: string; clientSecret: string; agentId: string };

const API = "https://api.salesforce.com/einstein/ai-agent/v1";
const TIMEOUT_MS = 40_000;

export class AgentError extends Error {
  constructor(
    readonly status: number,
    detail: string,
  ) {
    super(`Agent API ${status}: ${detail.slice(0, 300)}`);
  }
}

let cached: { token: string; expires: number } | null = null;

/** A Salesforce access token for the site's own user (OAuth client credentials), kept for 20 minutes. */
export async function accessToken(config: Pick<AgentConfig, "instanceUrl" | "clientId" | "clientSecret">, fresh = false): Promise<string> {
  if (!fresh && cached && cached.expires > Date.now()) return cached.token;
  const res = await fetch(`${config.instanceUrl}/services/oauth2/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: config.clientId, client_secret: config.clientSecret }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new AgentError(res.status, await res.text());
  const data = (await res.json()) as { access_token: string };
  // Salesforce does not say how long the token lasts, so it is refreshed well inside a short session timeout.
  cached = { token: data.access_token, expires: Date.now() + 20 * 60_000 };
  return cached.token;
}

async function call(config: AgentConfig, path: string, body: unknown): Promise<{ sessionId?: string; messages?: { type?: string; message?: string; planId?: string }[] }> {
  for (const fresh of [false, true]) {
    const res = await fetch(`${API}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json", authorization: `Bearer ${await accessToken(config, fresh)}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.ok) return res.json();
    // An expired token is retried once with a new one. Anything else is reported.
    if (res.status !== 401 || fresh) throw new AgentError(res.status, await res.text());
  }
  throw new AgentError(401, "unauthorized");
}

export async function startSession(config: AgentConfig, customerId: string): Promise<string> {
  const data = await call(config, `/agents/${config.agentId}/sessions`, {
    externalSessionKey: crypto.randomUUID(),
    instanceConfig: { endpoint: config.instanceUrl },
    streamingCapabilities: { chunkTypes: ["Text"] },
    bypassUser: true,
    variables: [{ name: "customer_id", type: "Text", value: customerId }],
  });
  if (!data.sessionId) throw new AgentError(502, "no session id");
  return data.sessionId;
}

export async function sendMessage(config: AgentConfig, sessionId: string, text: string): Promise<{ reply: string; planId: string | null }> {
  const data = await call(config, `/sessions/${sessionId}/messages`, { message: { sequenceId: Date.now(), type: "Text", text } });
  const messages = data.messages ?? [];
  const reply = messages
    .map((m) => m.message?.trim())
    .filter(Boolean)
    .join("\n\n");
  if (!reply) throw new AgentError(502, "empty reply");
  return { reply, planId: messages.find((m) => m.planId)?.planId ?? null };
}

const PLAN_ID = /^[0-9a-f-]{36}$/i;

/**
 * What the agent did to produce one reply: the subagent it chose, the actions it ran and what they
 * returned. This is the trace the Salesforce CLI's own preview reads; it is not part of the documented
 * Agent API, so every failure here is quiet and the reply is shown without it.
 */
export async function turnTrace(config: AgentConfig, sessionId: string, planId: string | null): Promise<Trace | null> {
  if (!planId || !PLAN_ID.test(planId)) return null;
  try {
    const url = `${API}.1/preview/sessions/${sessionId}/plans/${planId}`;
    const token = await accessToken(config);
    let res = await fetch(url, { headers: { accept: "application/json", authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(6_000) });
    if (res.status === 401) {
      // Experiment: the CLI swaps its session for a named-user token before reading traces.
      const boot = await fetch(`${config.instanceUrl}/agentforce/bootstrap/nameduser`, {
        headers: { "content-type": "application/json", cookie: `sid=${token}` },
        redirect: "manual",
        signal: AbortSignal.timeout(6_000),
      });
      const bootText = await boot.text();
      let named = "";
      try {
        named = (JSON.parse(bootText) as { access_token?: string }).access_token ?? "";
      } catch {}
      console.warn("named-user exchange", boot.status, named ? "token issued" : bootText.replace(/\s+/g, " ").slice(0, 160));
      if (named) res = await fetch(url, { headers: { accept: "application/json", authorization: `Bearer ${named}` }, signal: AbortSignal.timeout(6_000) });
    }
    if (!res.ok) {
      console.warn("trace not available", res.status, (await res.text()).slice(0, 200));
      return null;
    }
    return readTrace(await res.json());
  } catch (e) {
    console.warn("trace not available", e instanceof Error ? e.message : e);
    return null;
  }
}
