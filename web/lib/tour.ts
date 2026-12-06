// The guided tour, as data. The component in components/tour.tsx draws whatever this file says, so
// the order of the steps, what each one points at and where its card goes can be tested without a browser.

export type StoryId = "problem" | "platform" | "fix" | "maya";
export type TourStepId = StoryId | "chat" | "ask" | "switch" | "profiles" | "account" | "insights" | "about" | "phoneChat";

/**
 * The tour tells a story before it points at anything: the problem a shoe store has, what Salesforce
 * is and how it helps, an example customer, and then the visitor tries it. The progress bar shows these four parts.
 */
export const CHAPTERS = ["problem", "salesforce", "maya", "try"] as const;
export type Chapter = (typeof CHAPTERS)[number];

/** Which Salesforce product a step is about; the card shows its logo. */
export type TourProduct = "salesforce" | "agentforce" | "data360";

/** Where a step with something to do has got to. Steps with nothing to do are always "todo". */
export type TourPhase = "todo" | "flipped" | "waiting" | "done";

export type TourStep = {
  id: TourStepId;
  product: TourProduct;
  chapter: Chapter;
  /** A story card sits in the middle of the screen with a diagram, and points at nothing. */
  story?: true;
  /** The page the step lives on. Without one, the step works on whichever page is open. */
  path?: string;
  /** Opens or closes Puddles' panel when the step starts. */
  chat?: "open" | "closed";
};

/** What the tour needs to know about the chat, reported by the panel as things happen. */
export type ChatSignal = {
  /** The "Data 360 unified profile" switch. */
  unified: boolean;
  waiting: boolean;
  /** Replies received in this conversation. */
  answers: number;
  /** How many of those were given with the unified profile switched off. */
  webOnlyAnswers: number;
  problem: boolean;
};

export const QUIET_CHAT: ChatSignal = { unified: true, waiting: false, answers: 0, webOnlyAnswers: 0, problem: false };

const STORY: TourStep[] = [
  { id: "problem", product: "salesforce", chapter: "problem", story: true },
  { id: "platform", product: "salesforce", chapter: "salesforce", story: true },
  { id: "fix", product: "data360", chapter: "salesforce", story: true },
  { id: "maya", product: "data360", chapter: "maya", story: true },
];

const WIDE: TourStep[] = [
  ...STORY,
  { id: "chat", product: "agentforce", chapter: "try", chat: "open" },
  { id: "ask", product: "data360", chapter: "try", chat: "open" },
  { id: "switch", product: "data360", chapter: "try", chat: "open" },
  { id: "profiles", product: "salesforce", chapter: "try" },
  { id: "account", product: "salesforce", chapter: "try", path: "/account" },
  { id: "insights", product: "data360", chapter: "try", path: "/insights" },
  { id: "about", product: "salesforce", chapter: "try", path: "/about" },
];

// On a phone the open chat covers the whole page, so the three chat steps become one, and the
// story cards close the chat so that going Back to them shows the page behind.
const COMPACT: TourStep[] = [
  ...STORY.map((step): TourStep => ({ ...step, chat: "closed" })),
  { id: "phoneChat", product: "data360", chapter: "try", chat: "open" },
  { id: "insights", product: "data360", chapter: "try", path: "/insights", chat: "closed" },
  { id: "about", product: "salesforce", chapter: "try", path: "/about", chat: "closed" },
];

export const stepsFor = (compact: boolean): TourStep[] => (compact ? COMPACT : WIDE);

/** Where a step is in its part of the story: "2 of 7" while trying it out. */
export function placeInChapter(steps: TourStep[], index: number): { n: number; of: number } {
  const chapter = steps[index].chapter;
  const same = steps.filter((s) => s.chapter === chapter);
  return { n: same.indexOf(steps[index]) + 1, of: same.length };
}

/** How far a step has got, worked out from the chat alone so that going Back and Next again stays right. */
export function phaseOf(id: TourStepId, chat: ChatSignal): TourPhase {
  if (id === "ask") {
    if (chat.answers > 0) return "done";
    return chat.waiting ? "waiting" : "todo";
  }
  if (id === "switch") {
    if (chat.webOnlyAnswers > 0) return "done";
    if (chat.unified) return "todo";
    return chat.waiting ? "waiting" : "flipped";
  }
  return "todo";
}

/** The `data-tour` name of the element a step points at, or null for a card in the middle of the screen. */
export function targetOf(id: TourStepId, phase: TourPhase): string | null {
  switch (id) {
    case "problem":
    case "platform":
    case "fix":
    case "maya":
      return null;
    case "chat":
      return "chat";
    case "ask":
      return phase === "todo" ? "starter" : "chat";
    case "switch":
      return phase === "todo" ? "switch" : phase === "flipped" ? "starter" : "chat";
    case "phoneChat":
      return "switch";
    case "profiles":
      return "profile";
    case "account":
      return "orders";
    case "insights":
      return "insights-stats";
    case "about":
      return "about-answer";
  }
}

/** Whether the visitor may use what is highlighted. Elsewhere the highlight is only something to look at. */
export function canUse(id: TourStepId, phase: TourPhase): boolean {
  if (id === "ask" || id === "switch") return phase !== "waiting";
  // The profile menu can be opened and the shopper switched; the tour lights the open menu too.
  return id === "phoneChat" || id === "profiles";
}

export type Box = { left: number; top: number; width: number; height: number };
export type Size = { width: number; height: number };

const GAP = 16;
const EDGE = 12;
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));

/** The part of a box that is on screen, grown a little so the highlight does not touch what it frames. */
export function holeFor(target: Box, screen: Size, pad = 6): Box | null {
  const left = Math.max(0, target.left - pad);
  const top = Math.max(0, target.top - pad);
  const right = Math.min(screen.width, target.left + target.width + pad);
  const bottom = Math.min(screen.height, target.top + target.height + pad);
  if (right - left < 8 || bottom - top < 8) return null;
  return { left, top, width: right - left, height: bottom - top };
}

/**
 * Where the card goes: beside what it describes, on the first side with room (right, left, below,
 * above). When no side has room, it sits in the bottom right corner of the screen, over the highlight.
 * Without anything to point at, it sits in the middle.
 */
export function placeCard(hole: Box | null, card: Size, screen: Size): { left: number; top: number } {
  const maxLeft = Math.max(EDGE, screen.width - card.width - EDGE);
  const maxTop = Math.max(EDGE, screen.height - card.height - EDGE);
  if (!hole) return { left: clamp((screen.width - card.width) / 2, EDGE, maxLeft), top: clamp((screen.height - card.height) / 2, EDGE, maxTop) };

  const right = hole.left + hole.width;
  const bottom = hole.top + hole.height;
  // Beside something tall, the card sits level with its middle; beside something short, level with its top.
  const tall = hole.height > screen.height * 0.6;
  const beside = clamp(tall ? hole.top + (hole.height - card.height) / 2 : hole.top, EDGE, maxTop);
  const along = clamp(hole.left, EDGE, maxLeft);

  if (right + GAP + card.width + EDGE <= screen.width) return { left: right + GAP, top: beside };
  if (hole.left - GAP - card.width - EDGE >= 0) return { left: hole.left - GAP - card.width, top: beside };
  if (bottom + GAP + card.height + EDGE <= screen.height) return { left: along, top: bottom + GAP };
  if (hole.top - GAP - card.height - EDGE >= 0) return { left: along, top: hole.top - GAP - card.height };
  return { left: maxLeft, top: maxTop };
}

/** A step's wording: its usual title and body, and the ones shown once the visitor has done what it asks. */
export type StepWords = { title: string; body: string; flippedTitle?: string; flippedBody?: string; doneTitle?: string; doneBody?: string };
export type WordsKind = "" | "flipped" | "done";

/** Which of a step's wordings shows in a phase. While Puddles is answering, the card keeps the words it had. */
export function wordsKind(phase: TourPhase, chat: ChatSignal, words: StepWords): WordsKind {
  if (phase === "done" && words.doneTitle) return "done";
  if ((phase === "flipped" || (phase === "waiting" && !chat.unified)) && words.flippedTitle) return "flipped";
  return "";
}

export function wordsFor(words: StepWords, kind: WordsKind): { title: string; body: string } {
  if (kind === "done") return { title: words.doneTitle ?? words.title, body: words.doneBody ?? words.body };
  if (kind === "flipped") return { title: words.flippedTitle ?? words.title, body: words.flippedBody ?? words.body };
  return { title: words.title, body: words.body };
}

/** The name of a card's recording, and the words it speaks: the title, then the body. */
export const clipId = (id: string, kind: WordsKind) => (kind ? `${id}-${kind}` : id);
export const narration = (card: { title: string; body: string }) => `${card.title}. ${card.body}`;

/** Every card the tour can show, for scripts/tour-audio.mjs to record. */
export function tourClips(steps: Record<string, StepWords>): { id: string; text: string }[] {
  const out: { id: string; text: string }[] = [];
  for (const [id, words] of Object.entries(steps)) {
    out.push({ id: clipId(id, ""), text: narration(wordsFor(words, "")) });
    if (words.flippedTitle) out.push({ id: clipId(id, "flipped"), text: narration(wordsFor(words, "flipped")) });
    if (words.doneTitle) out.push({ id: clipId(id, "done"), text: narration(wordsFor(words, "done")) });
  }
  return out;
}
