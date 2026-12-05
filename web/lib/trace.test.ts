import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { readTrace } from "./trace.ts";

// A real trace of Maya asking "My Trail Runners are too tight", with the prompts removed.
const fixture: unknown = JSON.parse(readFileSync(new URL("./trace.fixture.json", import.meta.url), "utf8"));

test("a real trace becomes an ordered list of what the agent did", () => {
  const trace = readTrace(fixture);
  assert.ok(trace);
  const kinds = trace.steps.map((s) => s.kind);
  assert.deepEqual(kinds, ["think", "route", "think", "action", "set", "set", "think", "action", "set", "think", "safety", "check"]);
  assert.deepEqual(trace.steps[1], { kind: "route", to: "fit_and_exchanges" });
  const first = trace.steps[0];
  assert.ok(first.kind === "think" && first.chose[0] === "go_to_fit_and_exchanges" && first.ms > 0);
  assert.ok(trace.totalMs > 1000);
});

test("actions carry their data source, a plain note and their real output", () => {
  const trace = readTrace(fixture)!;
  const fit = trace.steps.filter((s) => s.kind === "action")[1];
  assert.ok(fit.kind === "action");
  assert.equal(fit.name, "get_fit_recommendation");
  assert.equal(fit.ok, true);
  assert.match(fit.source ?? "", /Data 360/);
  assert.match(fit.note ?? "", /kept size 9\.5/);
  assert.equal(trace.actions[1].output.recommendedSize, "9.5");
});

test("the customer id and the platform's own variables never appear in the steps", () => {
  const trace = readTrace(fixture)!;
  const shown = JSON.stringify(trace.steps);
  assert.doesNotMatch(shown, /C-10001|customer_id|AgentScriptInternal|__/);
  assert.deepEqual(
    trace.steps.filter((s) => s.kind === "set"),
    [
      { kind: "set", name: "order_id", value: "WEB-50010" },
      { kind: "set", name: "order_in_window", value: "true" },
      { kind: "set", name: "recommended_size", value: "9.5" },
    ],
  );
});

test("the agent's own check of its answer is kept", () => {
  const trace = readTrace(fixture)!;
  const check = trace.steps.find((s) => s.kind === "check");
  assert.ok(check?.kind === "check" && check.grounded && check.reason.length > 20);
});

test("anything that is not a trace gives null", () => {
  for (const bad of [null, "x", 3, {}, { plan: "no" }, { plan: [] }, { plan: [null, { type: "Other" }] }]) assert.equal(readTrace(bad), null);
});
