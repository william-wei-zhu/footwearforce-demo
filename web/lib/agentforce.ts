// Talks to the Agentforce agent through Salesforce's Agent API.
// Docs: https://developer.salesforce.com/docs/ai/agentforce/guide/agent-api-get-started.html
//
// The signed-in shopper is passed as the agent's `customer_id` variable when a session starts.
// The agent's actions read the shopper from that variable only, never from what is typed in chat.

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

async function call(config: AgentConfig, path: string, body: unknown): Promise<{ sessionId?: string; messages?: { type?: string; message?: string }[] }> {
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

/** Which data the agent's actions read: the unified profile, or only what the website itself knows. */
export type ProfileMode = "unified" | "web_only";

export async function startSession(config: AgentConfig, customerId: string, profileMode: ProfileMode = "unified"): Promise<string> {
  const data = await call(config, `/agents/${config.agentId}/sessions`, {
    externalSessionKey: crypto.randomUUID(),
    instanceConfig: { endpoint: config.instanceUrl },
    streamingCapabilities: { chunkTypes: ["Text"] },
    bypassUser: true,
    variables: [
      { name: "customer_id", type: "Text", value: customerId },
      { name: "profile_mode", type: "Text", value: profileMode },
    ],
  });
  if (!data.sessionId) throw new AgentError(502, "no session id");
  return data.sessionId;
}

/**
 * Sends one message. `turnKey` is a one-time key for this message: the agent hands it to every
 * action it runs, and the actions note what they did under it, to be read back with `takeTurn`.
 */
export async function sendMessage(config: AgentConfig, sessionId: string, text: string, turnKey: string): Promise<string> {
  const data = await call(config, `/sessions/${sessionId}/messages`, {
    message: { sequenceId: Date.now(), type: "Text", text },
    variables: [{ name: "turn_key", type: "Text", value: turnKey }],
  });
  const reply = (data.messages ?? [])
    .map((m) => m.message?.trim())
    .filter(Boolean)
    .join("\n\n");
  if (!reply) throw new AgentError(502, "empty reply");
  return reply;
}

/**
 * What the agent's actions did for the message sent under `turnKey`, as Salesforce recorded it.
 * Reading it also deletes it. The reply does not depend on this, so any failure returns null.
 */
export async function takeTurn(config: AgentConfig, turnKey: string): Promise<unknown> {
  try {
    for (const fresh of [false, true]) {
      const res = await fetch(`${config.instanceUrl}/services/apexrest/ff/turn`, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json", authorization: `Bearer ${await accessToken(config, fresh)}` },
        body: JSON.stringify({ key: turnKey }),
        signal: AbortSignal.timeout(8_000),
      });
      if (res.ok) return await res.json();
      if (res.status !== 401 || fresh) {
        console.warn("turn record not available", res.status);
        return null;
      }
    }
  } catch (e) {
    console.warn("turn record not available", e instanceof Error ? e.message : e);
  }
  return null;
}
