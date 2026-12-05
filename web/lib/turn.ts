// Turns the record of what the agent's actions did for one message into what the chat shows:
// cards drawn from the actions' real results, and a short list of the steps taken.
//
// The record comes from Salesforce (the FF_Turn Apex class). Each entry is one action that ran,
// with how long it took and what it returned. Nothing is passed to the browser as it came: every
// field is picked out and checked here, and product names, prices and pictures come from the
// site's own catalog, looked up by SKU. The catalog is passed in, so this file has no imports and
// can be tested on its own.

export type Catalog = { products: { sku: string; name: string; image: string; price: number; line: string; waterproof: boolean; sized: boolean }[]; sizes: number[] };

type Item = { sku: string; name: string; image: string };

export type Card =
  | ({ kind: "order"; orderId: string; size: string; status: string; delivered: string; daysLeft: number; inWindow: boolean } & Item)
  | ({ kind: "sizes"; current: string; recommended: string; fromHistory: boolean; evidence: string; canExchange: boolean } & Item)
  | ({ kind: "exchange"; number: string; from: string; to: string; shipping: string; fee: number; caseNumber: string; tier: string } & Item)
  | { kind: "products"; items: (Item & { price: number; line: string; waterproof: boolean })[] }
  | ({ kind: "review"; size: string; quantity: number; unitPrice: number; total: number; fromHistory: boolean; otherSizes: string[] } & Item)
  | ({ kind: "placed"; orderId: string; size: string; quantity: number; total: number; status: string } & Item)
  | { kind: "profile"; tier: string; points: number; windowDays: number; web: number; store: number; returns: number; spend: number }
  | { kind: "case"; number: string };

export type Step = { action: string; ms: number; ok: boolean; source?: string; note?: string };

export type Turn = { steps: Step[]; cards: Card[] };

const ACTIONS = new Set(["get_order_status", "get_fit_recommendation", "create_exchange", "open_support_case", "get_customer_snapshot", "browse_products", "review_order", "place_order"]);
const MAX_STEPS = 12;

type Raw = Record<string, unknown>;
const isObject = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v: unknown, max = 80): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : NaN);
const count = (v: unknown): number => (Number.isInteger(num(v)) && num(v) >= 0 ? num(v) : 0);

/** Whether the action did what it was asked. Every action reports this under its own name. */
function succeeded(out: Raw): boolean {
  for (const flag of ["found", "created", "placed", "valid"]) if (out[flag] === false) return false;
  return true;
}

export function readTurn(raw: unknown, catalog: Catalog): Turn {
  const SHOE_SIZES = catalog.sizes;
  const productBySku = (sku: string) => catalog.products.find((p) => p.sku === sku);
  const size = (v: unknown): string => (SHOE_SIZES.includes(num(v)) ? String(num(v)) : "");
  const item = (sku: unknown): Item | null => {
    const product = productBySku(text(sku, 10));
    return product ? { sku: product.sku, name: product.name, image: product.image } : null;
  };
  const list = isObject(raw) && Array.isArray(raw.steps) ? raw.steps : [];
  const steps: Step[] = [];
  const outputs = new Map<string, Raw>();

  for (const entry of list.slice(0, MAX_STEPS)) {
    if (!isObject(entry) || typeof entry.action !== "string" || !ACTIONS.has(entry.action) || !isObject(entry.out)) continue;
    const out = entry.out;
    outputs.set(entry.action, out); // when an action ran twice in one message, its last result is the one that stands
    steps.push({
      action: entry.action,
      ms: Math.min(60_000, count(entry.ms)),
      ok: succeeded(out),
      source: text(out.dataSource, 200) || undefined,
      // Only sentences the Apex actions write for people are shown.
      note: text(out.summary, 500) || text(out.evidence, 500) || text(out.message, 500) || undefined,
    });
  }

  const cards: Card[] = [];
  const order = outputs.get("get_order_status");
  const fit = outputs.get("get_fit_recommendation");
  const fitItem = fit ? item(fit.sku) : null;
  const recommended = fit ? size(fit.recommendedSize) : "";

  if (fit && fitItem && recommended) {
    // The agent does not always tell the fit action which size the shopper has now, so the order
    // just looked up fills it in when it is the same shoe.
    const sameShoe = !!order && order.found !== false && text(order.sku, 10) === fitItem.sku;
    const current = size(fit.currentSize) || (sameShoe ? size(order.size) : "");
    cards.push({
      kind: "sizes",
      ...fitItem,
      current,
      recommended,
      fromHistory: fit.basis === "history",
      evidence: text(fit.evidence, 500),
      // An exchange is offered only for the order just looked up, when it is the same shoe and still inside the window.
      canExchange: sameShoe && order.withinReturnWindow === true && current !== "" && current !== recommended,
    });
  } else if (order && order.found === true) {
    const orderItem = item(order.sku);
    if (orderItem && text(order.orderId, 20)) {
      cards.push({
        kind: "order",
        ...orderItem,
        orderId: text(order.orderId, 20),
        size: size(order.size),
        status: text(order.status, 40),
        delivered: text(order.deliveredDate, 20),
        daysLeft: count(order.daysLeftInWindow),
        inWindow: order.withinReturnWindow === true,
      });
    }
  }

  const exchange = outputs.get("create_exchange");
  const exchangeItem = exchange ? item(exchange.sku) : null;
  if (exchange && exchange.created === true && exchangeItem && size(exchange.toSize)) {
    cards.push({
      kind: "exchange",
      ...exchangeItem,
      number: text(exchange.exchangeNumber, 20),
      from: size(exchange.fromSize),
      to: size(exchange.toSize),
      shipping: text(exchange.shipping, 20),
      fee: Number.isFinite(num(exchange.fee)) && num(exchange.fee) >= 0 ? num(exchange.fee) : 0,
      caseNumber: text(exchange.caseNumber, 20),
      tier: text(exchange.loyaltyTier, 10),
    });
  }

  const support = outputs.get("open_support_case");
  if (support && support.created === true && text(support.caseNumber, 20)) cards.push({ kind: "case", number: text(support.caseNumber, 20) });

  const profile = outputs.get("get_customer_snapshot");
  if (profile && profile.found === true) {
    cards.push({
      kind: "profile",
      tier: text(profile.loyaltyTier, 10),
      points: count(profile.loyaltyPoints),
      windowDays: count(profile.returnWindowDays),
      web: count(profile.websiteOrders),
      store: count(profile.storePurchases),
      returns: count(profile.returns),
      spend: Number.isFinite(num(profile.lifetimeSpend)) ? Math.max(0, num(profile.lifetimeSpend)) : 0,
    });
  }

  const placed = outputs.get("place_order");
  const review = outputs.get("review_order");
  const browse = outputs.get("browse_products");
  const placedItem = placed ? item(placed.sku) : null;
  const reviewItem = review ? item(review.sku) : null;
  if (placed && placed.placed === true && placedItem && text(placed.orderId, 20)) {
    cards.push({
      kind: "placed",
      ...placedItem,
      orderId: text(placed.orderId, 20),
      size: size(placed.size),
      quantity: Math.max(1, count(placed.quantity)),
      total: productBySku(placedItem.sku)!.price * Math.max(1, count(placed.quantity)),
      status: text(placed.status, 40),
    });
  } else if (review && review.valid === true && reviewItem) {
    const product = productBySku(reviewItem.sku)!;
    const quantity = Math.max(1, count(review.quantity));
    const chosen = size(review.size);
    if (!product.sized || chosen) {
      const at = SHOE_SIZES.indexOf(Number(chosen));
      cards.push({
        kind: "review",
        ...reviewItem,
        size: chosen,
        quantity,
        unitPrice: product.price,
        total: product.price * quantity,
        fromHistory: review.sizeBasis === "history",
        otherSizes: product.sized ? [SHOE_SIZES[at - 1], SHOE_SIZES[at + 1]].filter((s) => s !== undefined).map(String) : [],
      });
    }
  } else if (browse) {
    const items = text(browse.skus, 60)
      .split(",")
      .map((sku) => productBySku(sku.trim()))
      .filter((p) => p !== undefined)
      .map((p) => ({ sku: p.sku, name: p.name, image: p.image, price: p.price, line: p.line, waterproof: p.waterproof }));
    if (items.length > 0) cards.push({ kind: "products", items });
  }

  return { steps, cards };
}
