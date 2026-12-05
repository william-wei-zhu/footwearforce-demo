// Follow-up questions offered under each of Puddles' replies. They are chosen in the browser from
// the reply's own words, so they cost nothing and never change what the agent says. Every option
// is something the agent can actually answer or do.

const GENERAL = [
  "Where is my latest order?",
  "How long do I have to return something?",
  "What size should I get in the Tidewater Trail?",
  "What do I get at my loyalty tier?",
  "My Trail Runners are too tight",
];

const has = (text: string, pattern: RegExp) => pattern.test(text);

/** Two or three follow-ups for a reply. `asked` is what the shopper has already said, so nothing is offered twice. */
export function followUps(reply: string, asked: string[]): string[] {
  const text = reply.toLowerCase();
  const already = new Set(asked.map((q) => q.trim().toLowerCase()));
  const question = text.trimEnd().endsWith("?");
  let picks: string[];

  // Only the closing question decides: "want details about exchanges?" is not an offer to set one up.
  const closing = text.slice(Math.max(text.lastIndexOf(". "), text.lastIndexOf("! ")) + 1);
  if (question && has(closing, /(set (it |this |that )?up|arrange|start|create|go ahead)[^?]*/) && has(text, /exchange/) && !has(text, /support team/)) {
    // Puddles has offered to set up an exchange.
    picks = ["Yes, please set it up", "What will the exchange cost me?", "How long do I have to decide?"];
  } else if (question && has(text, /support team|exception/)) {
    // Outside the return window: Puddles has offered to ask a person.
    picks = ["Yes, please ask the support team", "No thanks", "What size should I get next time?"];
  } else if (has(text, /exchange (is|has been) (set|created)|your exchange|return label/)) {
    // The exchange is done.
    picks = ["Where is my latest order?", "What do I get at my loyalty tier?", "How long do I have to return something?"];
  } else {
    picks = GENERAL;
  }
  return picks.filter((q) => !already.has(q.toLowerCase())).slice(0, 3);
}
