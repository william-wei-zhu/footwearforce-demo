import assert from "node:assert/strict";
import { test } from "node:test";
import { followUps } from "./suggest.ts";

test("an exchange offer gets a yes, the cost and the deadline", () => {
  const out = followUps("I recommend 9.5. Would you like me to set up the exchange for size 9.5?", ["My Trail Runners are too tight"]);
  assert.deepEqual(out, ["Yes, please set it up", "What will the exchange cost me?", "How long do I have to decide?"]);
});

test("an out-of-window answer offers the support team", () => {
  const out = followUps("You are 11 days past the window. Would you like me to ask the support team to make an exception for your exchange?", []);
  assert.equal(out[0], "Yes, please ask the support team");
});

test("a finished exchange moves on to other topics", () => {
  const out = followUps("Your exchange is set, Maya. A prepaid return label is going to your email.", []);
  assert.ok(!out.some((q) => q.startsWith("Yes")));
  assert.equal(out.length, 3);
});

test("a plain answer offers general questions, never one already asked, and at most three", () => {
  const out = followUps("Maya, you are in the Gold loyalty tier.", ["Where is my latest order?", "what do i get at my loyalty tier?"]);
  assert.equal(out.length, 3);
  assert.ok(!out.includes("Where is my latest order?"));
  assert.ok(!out.includes("What do I get at my loyalty tier?"));
});

test("a question that only mentions exchanges is not treated as an offer to set one up", () => {
  const out = followUps("Your latest order was delivered on November 27. Would you like details about returns or exchanges?", ["Where is my latest order?"]);
  assert.ok(!out.some((q) => q.startsWith("Yes")));
  assert.ok(!out.includes("Where is my latest order?"));
});
