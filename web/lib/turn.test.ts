import assert from "node:assert/strict";
import { test } from "node:test";
import { readTurn, type Catalog } from "./turn.ts";

const catalog: Catalog = {
  sizes: [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10, 10.5, 11, 11.5, 12, 13],
  products: [
    { sku: "FF-TT", name: "Tidewater Trail", image: "/images/tidewater-trail.jpg", price: 165, line: "Trail Running", waterproof: true, sized: true },
    { sku: "FF-MS", name: "Merino Trail Socks 3-Pack", image: "/images/merino-socks.jpg", price: 36, line: "Accessories", waterproof: false, sized: false },
  ],
};
const step = (action: string, out: Record<string, unknown>, ms = 400) => ({ action, ms, out });
const source = "Data 360 unified profile (identity resolution on email and phone)";
const order = (extra: Record<string, unknown> = {}) =>
  step("get_order_status", { found: true, orderId: "WEB-50010", sku: "FF-TT", size: "9", status: "Delivered", deliveredDate: "Nov 27, 2026", daysLeftInWindow: 82, withinReturnWindow: true, summary: "Order WEB-50010: Tidewater Trail size 9.", dataSource: source, ...extra });
const fit = step("get_fit_recommendation", { sku: "FF-TT", productName: "Tidewater Trail", currentSize: "9", recommendedSize: "9.5", basis: "history", evidence: "Kept size 9.5 in the hiker.", dataSource: source });

test("a fit question inside the return window gives one size card that offers the exchange", () => {
  const turn = readTurn({ steps: [order(), fit] }, catalog);
  assert.deepEqual(
    turn.steps.map((s) => [s.action, s.ok, s.source === source]),
    [
      ["get_order_status", true, true],
      ["get_fit_recommendation", true, true],
    ],
  );
  assert.equal(turn.steps[1].note, "Kept size 9.5 in the hiker.");
  assert.equal(turn.cards.length, 1);
  const card = turn.cards[0];
  assert.ok(card.kind === "sizes" && card.recommended === "9.5" && card.current === "9" && card.fromHistory && card.canExchange);
  assert.equal(card.name, "Tidewater Trail");
  assert.equal(card.image, "/images/tidewater-trail.jpg");
});

test("the current size comes from the order when the fit action was not told it", () => {
  const bare = step("get_fit_recommendation", { sku: "FF-TT", currentSize: "", recommendedSize: "9.5", basis: "history" });
  const card = readTurn({ steps: [order(), bare] }, catalog).cards[0];
  assert.ok(card.kind === "sizes" && card.current === "9" && card.canExchange);
});

test("outside the return window the size card does not offer an exchange", () => {
  const card = readTurn({ steps: [order({ withinReturnWindow: false }), fit] }, catalog).cards[0];
  assert.ok(card.kind === "sizes" && !card.canExchange);
});

test("an order lookup on its own gives an order card", () => {
  const card = readTurn({ steps: [order()] }, catalog).cards[0];
  assert.ok(card.kind === "order" && card.orderId === "WEB-50010" && card.size === "9" && card.daysLeft === 82 && card.inWindow);
});

test("a created exchange and a refused one", () => {
  const made = readTurn({ steps: [step("create_exchange", { created: true, exchangeNumber: "EX-00004", sku: "FF-TT", fromSize: "9", toSize: "9.5", shipping: "Express", fee: 0, caseNumber: "00001040", loyaltyTier: "Gold", message: "Exchange EX-00004 created." })] }, catalog);
  const card = made.cards[0];
  assert.ok(card.kind === "exchange" && card.number === "EX-00004" && card.from === "9" && card.to === "9.5" && card.fee === 0 && card.shipping === "Express");
  const refused = readTurn({ steps: [step("create_exchange", { created: false, message: "Outside the 30-day window." })] }, catalog);
  assert.equal(refused.cards.length, 0);
  assert.deepEqual(refused.steps, [{ action: "create_exchange", ms: 400, ok: false, source: undefined, note: "Outside the 30-day window." }]);
});

test("ordering: products, then a review with nearby sizes, then the placed order", () => {
  const browse = readTurn({ steps: [step("browse_products", { skus: "FF-TT,FF-MS,FF-XX", count: 3 })] }, catalog).cards[0];
  assert.ok(browse.kind === "products" && browse.items.length === 2 && browse.items[0].price === 165);

  const review = readTurn({ steps: [step("review_order", { valid: true, sku: "FF-TT", size: "9.5", quantity: "2", total: 1, sizeBasis: "history" })] }, catalog).cards[0];
  assert.ok(review.kind === "review" && review.size === "9.5" && review.quantity === 2 && review.fromHistory);
  assert.equal(review.total, 330, "the price comes from the site's catalog, not from the record");
  assert.deepEqual(review.otherSizes, ["9", "10"]);

  const socks = readTurn({ steps: [step("review_order", { valid: true, sku: "FF-MS", size: "", quantity: "1", sizeBasis: "" })] }, catalog).cards[0];
  assert.ok(socks.kind === "review" && socks.size === "" && socks.otherSizes.length === 0 && socks.total === 36);

  const placed = readTurn({ steps: [step("place_order", { placed: true, orderId: "WEB-90001", sku: "FF-TT", size: "9.5", quantity: "1", status: "Processing" })] }, catalog).cards[0];
  assert.ok(placed.kind === "placed" && placed.orderId === "WEB-90001" && placed.total === 165);

  assert.equal(readTurn({ steps: [step("review_order", { valid: false, needsSize: true, sku: "", message: "A size is needed." })] }, catalog).cards.length, 0);
});

test("the profile and a support case", () => {
  const profile = readTurn({ steps: [step("get_customer_snapshot", { found: true, loyaltyTier: "Gold", loyaltyPoints: 1348, returnWindowDays: 90, websiteOrders: 10, storePurchases: 2, returns: 1, lifetimeSpend: 1777.5 })] }, catalog).cards[0];
  assert.deepEqual(profile, { kind: "profile", tier: "Gold", points: 1348, windowDays: 90, web: 10, store: 2, returns: 1, spend: 1777.5 });
  const support = readTurn({ steps: [step("open_support_case", { created: true, caseNumber: "00001041", message: "Case 00001041 opened." })] }, catalog).cards[0];
  assert.deepEqual(support, { kind: "case", number: "00001041" });
});

test("anything unexpected is dropped rather than shown", () => {
  for (const bad of [null, "x", {}, { steps: "no" }, { steps: [null, 3, { action: "drop_tables", out: {} }, { action: "review_order" }] }]) {
    assert.deepEqual(readTurn(bad, catalog), { steps: [], cards: [] });
  }
  const odd = readTurn({ steps: [step("get_fit_recommendation", { sku: "FF-TT", recommendedSize: "9.25", basis: "history" }), step("place_order", { placed: true, sku: "<img>", orderId: "WEB-1" })] }, catalog);
  assert.equal(odd.cards.length, 0, "a size the store does not sell, or an unknown product, makes no card");
  assert.equal(odd.steps.length, 2);
});
