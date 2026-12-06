import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { canUse, CHAPTERS, clipId, placeInTour, holeFor, narration, phaseOf, placeCard, QUIET_CHAT, stepsFor, targetOf, tourClips, wordsFor, wordsKind } from "./tour.ts";

const screen = { width: 1440, height: 900 };
const card = { width: 430, height: 300 };

const story = ["problem", "cause", "fix", "maya"];

test("both tours open with the same story, then wide screens get six steps and phones three", () => {
  assert.deepEqual(stepsFor(false).map((s) => s.id), [...story, "chat", "ask", "switch", "account", "insights", "about"]);
  assert.deepEqual(stepsFor(true).map((s) => s.id), [...story, "phoneChat", "insights", "about"]);
});

test("the story goes problem, fix, Maya, then trying it, and its cards point at nothing", () => {
  for (const compact of [false, true]) {
    const steps = stepsFor(compact);
    const order = steps.map((s) => CHAPTERS.indexOf(s.chapter));
    assert.deepEqual(order, [...order].sort((a, b) => a - b));
    assert.deepEqual([...new Set(steps.map((s) => s.chapter))], [...CHAPTERS]);
    for (const step of steps.filter((s) => s.story)) assert.equal(targetOf(step.id, "todo"), null);
    assert.ok(steps.filter((s) => s.story).every((s) => s.chapter !== "try"));
  }
});

test("the progress line numbers the whole tour as one run", () => {
  const wide = stepsFor(false);
  assert.equal(wide.length, 10);
  assert.deepEqual(placeInTour(wide, 0), { n: 1, of: 10 });
  assert.deepEqual(placeInTour(wide, 4), { n: 5, of: 10 });
  assert.deepEqual(placeInTour(stepsFor(true), 6), { n: 7, of: 7 });
});

test("the cost and its cause are both part of the problem", () => {
  const chapters = Object.fromEntries(stepsFor(false).map((s) => [s.id, s.chapter]));
  assert.equal(chapters.problem, "problem");
  assert.equal(chapters.cause, "problem");
  assert.equal(chapters.fix, "salesforce");
});

test("on a phone the page steps close the chat, which would cover them", () => {
  for (const step of stepsFor(true)) if (step.path) assert.equal(step.chat, "closed");
});

test("the ask step moves from the question to the answer", () => {
  assert.equal(phaseOf("ask", QUIET_CHAT), "todo");
  assert.equal(phaseOf("ask", { ...QUIET_CHAT, waiting: true }), "waiting");
  assert.equal(phaseOf("ask", { ...QUIET_CHAT, answers: 1 }), "done");
  assert.equal(targetOf("ask", "todo"), "starter");
  assert.equal(targetOf("ask", "done"), "chat");
});

test("the switch step needs the switch off and then an answer given without the unified profile", () => {
  const asked = { ...QUIET_CHAT, answers: 1 };
  assert.equal(phaseOf("switch", asked), "todo");
  assert.equal(phaseOf("switch", { ...asked, unified: false }), "flipped");
  assert.equal(phaseOf("switch", { ...asked, unified: false, waiting: true }), "waiting");
  assert.equal(phaseOf("switch", { ...asked, unified: false, answers: 2, webOnlyAnswers: 1 }), "done");
  // Switching it back on afterwards does not undo the step.
  assert.equal(phaseOf("switch", { ...asked, unified: true, answers: 2, webOnlyAnswers: 1 }), "done");
  assert.equal(targetOf("switch", "todo"), "switch");
  assert.equal(targetOf("switch", "flipped"), "starter");
});

test("only the steps with something to do let the visitor use the highlight", () => {
  assert.equal(canUse("chat", "todo"), false);
  assert.equal(canUse("account", "todo"), false);
  assert.equal(canUse("ask", "todo"), true);
  assert.equal(canUse("ask", "waiting"), false);
  assert.equal(canUse("switch", "flipped"), true);
});

test("the highlight is cut to the screen and dropped when nothing of it shows", () => {
  assert.deepEqual(holeFor({ left: 0, top: -50, width: 560, height: 2000 }, screen), { left: 0, top: 0, width: 566, height: 900 });
  assert.equal(holeFor({ left: 100, top: 1200, width: 300, height: 80 }, screen), null);
});

test("the card sits in the middle when it points at nothing", () => {
  assert.deepEqual(placeCard(null, card, screen), { left: 505, top: 300 });
});

test("the card sits to the right of the chat panel, level with its middle", () => {
  assert.deepEqual(placeCard({ left: 0, top: 0, width: 560, height: 900 }, card, screen), { left: 576, top: 300 });
});

test("the card sits level with the top of a short thing beside it", () => {
  assert.deepEqual(placeCard({ left: 16, top: 400, width: 528, height: 48 }, card, screen), { left: 560, top: 400 });
});

test("the card goes under something wide, and to the left of something at the right edge", () => {
  assert.deepEqual(placeCard({ left: 300, top: 200, width: 1120, height: 120 }, card, screen), { left: 300, top: 336 });
  assert.deepEqual(placeCard({ left: 1300, top: 60, width: 128, height: 44 }, card, screen), { left: 854, top: 60 });
});

test("with no room on any side the card takes the bottom right corner and stays on screen", () => {
  assert.deepEqual(placeCard({ left: 0, top: 0, width: 1440, height: 900 }, card, screen), { left: 998, top: 588 });
  const small = { width: 360, height: 640 };
  const spot = placeCard({ left: 0, top: 0, width: 360, height: 640 }, { width: 336, height: 280 }, small);
  assert.ok(spot.left >= 12 && spot.left + 336 <= small.width - 12);
});

const copy = JSON.parse(readFileSync(new URL("../content/copy.json", import.meta.url), "utf8"));

test("every step has wording, and every card has a recording name", () => {
  for (const compact of [false, true]) for (const step of stepsFor(compact)) assert.ok(copy.tour.steps[step.id]?.title, step.id);
  assert.deepEqual(
    tourClips(copy.tour.steps).map((c) => c.id),
    ["problem", "cause", "fix", "maya", "chat", "ask", "ask-done", "switch", "switch-flipped", "switch-done", "account", "insights", "about", "phoneChat"],
  );
});

test("the card keeps the second question's words while Puddles answers it", () => {
  const words = copy.tour.steps.switch;
  const off = { ...QUIET_CHAT, answers: 1, unified: false };
  assert.equal(wordsKind("flipped", off, words), "flipped");
  assert.equal(wordsKind("waiting", { ...off, waiting: true }, words), "flipped");
  assert.equal(wordsKind("waiting", { ...QUIET_CHAT, waiting: true }, copy.tour.steps.ask), "");
  assert.equal(clipId("switch", "done"), "switch-done");
  assert.equal(narration(wordsFor(words, "done")), `${words.doneTitle}. ${words.doneBody}`);
});

test("a recording is only used for the exact words it speaks", () => {
  const list = JSON.parse(readFileSync(new URL("./tour-audio.json", import.meta.url), "utf8"));
  const now = new Map(tourClips(copy.tour.steps).map((c) => [c.id, c.text]));
  for (const id of Object.keys(list.clips)) assert.ok(now.has(id), `${id} is no longer a card`);
});
