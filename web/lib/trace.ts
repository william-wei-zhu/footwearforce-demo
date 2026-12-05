// Reduces Salesforce's trace of one agent turn to what the storefront shows and uses.
//
// The trace lists every step the agent took: which subagent it chose, each model call, each action
// with its real inputs and outputs, the variables it set and its own check of the answer. It also
// holds prompts and customer ids, so nothing from it reaches the browser except the short, fixed
// set of fields picked out here.

export type Step =
  | { kind: "think"; agent: string; ms: number; chose: string[] }
  | { kind: "route"; to: string }
  | { kind: "action"; name: string; ok: boolean; ms: number; source?: string; note?: string }
  | { kind: "set"; name: string; value: string }
  | { kind: "check"; grounded: boolean; reason: string }
  | { kind: "safety"; score: number };

/** One action the agent ran, with what it returned. Stays on the server; cards are built from it. */
export type ActionRun = { name: string; ok: boolean; output: Record<string, unknown> };

export type Trace = { steps: Step[]; actions: ActionRun[]; totalMs: number };

const MAX_STEPS = 40;

type Raw = Record<string, unknown>;

const isObject = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);

/** Some trace fields arrive as objects and some as JSON text, depending on the step. */
function objectOf(v: unknown): Raw {
  if (isObject(v)) return v;
  if (typeof v !== "string") return {};
  try {
    const parsed: unknown = JSON.parse(v);
    return isObject(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

const text = (v: unknown, max: number): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const name = (v: unknown): string => text(v, 60).replace(/[^\w .-]/g, "");

/** Variables the shopper may see. Everything else (the customer id, the platform's own state) is left out. */
const SHOWN_VARIABLES = new Set(["order_id", "order_in_window", "recommended_size", "exchange_number", "pending_sku", "pending_size", "pending_qty", "pending_total", "order_number"]);

export function readTrace(raw: unknown): Trace | null {
  if (!isObject(raw) || !Array.isArray(raw.plan)) return null;
  const steps: Step[] = [];
  const actions: ActionRun[] = [];
  let first = 0;
  let last = 0;

  for (const entry of raw.plan) {
    if (!isObject(entry)) continue;
    const start = num(entry.startExecutionTime);
    const end = num(entry.endExecutionTime);
    if (start && (!first || start < first)) first = start;
    if (end > last) last = end;
    const data = objectOf(entry.data);

    switch (entry.type) {
      case "LLMStep": {
        const response = objectOf(data.prompt_response);
        const calls = Array.isArray(response.tool_invocations) ? response.tool_invocations : [];
        const chose = calls.map((c) => name(objectOf(objectOf(c).function).name)).filter(Boolean);
        steps.push({ kind: "think", agent: name(data.agent_name), ms: num(data.execution_latency) || Math.max(0, end - start), chose });
        break;
      }
      case "TransitionStep":
        steps.push({ kind: "route", to: name(data.to_agent) });
        break;
      case "FunctionStep": {
        const fn = objectOf(entry.function);
        const output = objectOf(fn.output);
        const ok = output.__action_execution_status__ === "success";
        const action = name(fn.name);
        if (!action) break;
        actions.push({ name: action, ok, output });
        // Only text the Apex actions write for people is shown: the data source and one plain summary.
        const note = text(output.summary, 400) || text(output.evidence, 400) || text(output.message, 400);
        steps.push({ kind: "action", name: action, ok, ms: num(entry.executionLatency) || Math.max(0, end - start), source: text(output.dataSource, 120) || undefined, note: note || undefined });
        break;
      }
      case "VariableUpdateStep": {
        const updates = Array.isArray(data.variable_updates) ? data.variable_updates : [];
        for (const u of updates) {
          const update = objectOf(u);
          const variable = name(update.variable_name);
          if (!SHOWN_VARIABLES.has(variable)) continue;
          const value = update.variable_new_value;
          const shown = typeof value === "string" ? text(value, 60) : typeof value === "number" || typeof value === "boolean" ? String(value) : "";
          if (shown) steps.push({ kind: "set", name: variable, value: shown });
        }
        break;
      }
      case "OutputEvaluationStep":
        if (entry.evaluationType === "groundedness") steps.push({ kind: "check", grounded: entry.category === "GROUNDED", reason: text(entry.reason, 400) });
        break;
      case "PlannerResponseStep": {
        const score = num(objectOf(entry.safetyScore).safety_score);
        if (score) steps.push({ kind: "safety", score: Math.round(score * 1000) / 1000 });
        break;
      }
    }
  }

  if (steps.length === 0) return null;
  return { steps: steps.slice(0, MAX_STEPS), actions, totalMs: first && last > first ? last - first : 0 };
}
