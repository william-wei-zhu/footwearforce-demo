import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanMessage, createDailyBudget, createLimiter, trustedClientIp } from "./rate-limit.ts";

const headers = (h: Record<string, string>) => ({ get: (n: string) => h[n.toLowerCase()] ?? null });

test("uses the platform header over X-Forwarded-For", () => {
  assert.equal(trustedClientIp(headers({ "x-real-ip": "9.9.9.9", "x-forwarded-for": "1.1.1.1, 2.2.2.2" })), "9.9.9.9");
});

test("a forged leftmost X-Forwarded-For hop does not change the key", () => {
  const a = trustedClientIp(headers({ "x-forwarded-for": "6.6.6.6, 2.2.2.2" }));
  const b = trustedClientIp(headers({ "x-forwarded-for": "7.7.7.7, 2.2.2.2" }));
  assert.equal(a, "2.2.2.2");
  assert.equal(a, b);
});

test("falls back to a single shared key when no header is present", () => {
  assert.equal(trustedClientIp(headers({})), "unknown");
});

test("limiter allows up to the max, then blocks, then recovers after the window", () => {
  const limiter = createLimiter(2, 1000);
  assert.equal(limiter.take("a", 0), true);
  assert.equal(limiter.take("a", 10), true);
  assert.equal(limiter.take("a", 20), false);
  assert.equal(limiter.take("b", 20), true);
  assert.equal(limiter.take("a", 1011), true);
});

test("daily budget stops at the cap and resets the next UTC day", () => {
  const budget = createDailyBudget(2);
  const day1 = Date.UTC(2026, 11, 4, 10);
  assert.equal(budget.spend(day1), true);
  assert.equal(budget.spend(day1), true);
  assert.equal(budget.spend(day1), false);
  assert.equal(budget.spend(Date.UTC(2026, 11, 5, 0, 1)), true);
});

test("cleanMessage trims, collapses spaces and rejects empty, long or non-text input", () => {
  assert.equal(cleanMessage("  my   shoes\nare tight "), "my shoes are tight");
  assert.equal(cleanMessage("   "), null);
  assert.equal(cleanMessage("x".repeat(601)), null);
  assert.equal(cleanMessage(42), null);
});
