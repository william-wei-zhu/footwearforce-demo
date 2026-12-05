#!/usr/bin/env node
// Generates FootwearForce's fictional source data as CSV files in data/out/.
// Everything is seeded, so the same --as-of date always produces the same files.
//
//   node data/generate.mjs                 # as of today
//   node data/generate.mjs --as-of 2026-12-10
//
// Three "source systems" are produced, each identifying customers differently,
// which is what gives Data 360 identity resolution something real to do:
//   crm_contacts.csv  loyalty members: full name, email, phone
//   web_orders.csv    website orders: full name, email
//   store_sales.csv   store tills: "M. Chen", phone, email only sometimes
// returns.csv covers both channels.

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, "out");

const args = process.argv.slice(2);
const asOfArg = args.includes("--as-of") ? args[args.indexOf("--as-of") + 1] : null;
const asOf = asOfArg ? new Date(`${asOfArg}T12:00:00Z`) : new Date();
if (Number.isNaN(asOf.getTime())) {
  console.error(`Invalid --as-of date: ${asOfArg}`);
  process.exit(1);
}
asOf.setUTCHours(12, 0, 0, 0);

// ---------- seeded randomness ----------
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261204);
const pick = (list) => list[Math.floor(rand() * list.length)];
const chance = (p) => rand() < p;
const between = (min, max) => min + Math.floor(rand() * (max - min + 1));

const daysAgo = (n) => {
  const d = new Date(asOf);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
};

// ---------- catalog ----------
export const PRODUCTS = [
  { sku: "FF-RR", name: "Rainline Road", line: "Road Running", price: 150, sized: true, waterproof: false,
    blurb: "Water-resistant knit road shoe for everyday miles in drizzle." },
  { sku: "FF-TT", name: "Tidewater Trail", line: "Trail Running", price: 165, sized: true, waterproof: true,
    blurb: "Fully waterproof trail runner with a sealed membrane and deep lugs." },
  { sku: "FF-CH", name: "Cedar Mid Hiker", line: "Hiking", price: 185, sized: true, waterproof: true,
    blurb: "Waterproof mid-height boot for wet trails and long weekends." },
  { sku: "FF-SJ", name: "Stormshell Run Jacket", line: "Apparel", price: 140, sized: false, waterproof: true,
    blurb: "Packable waterproof shell that breathes on the climb." },
  { sku: "FF-MS", name: "Merino Trail Socks 3-Pack", line: "Accessories", price: 36, sized: false, waterproof: false,
    blurb: "Merino blend socks that stay warm when wet." },
];
const bySku = Object.fromEntries(PRODUCTS.map((p) => [p.sku, p]));
const SHOES = PRODUCTS.filter((p) => p.sized);
const EXTRAS = PRODUCTS.filter((p) => !p.sized);

const CITIES = [
  ["Seattle", "WA", "206"], ["Tacoma", "WA", "253"], ["Bellingham", "WA", "360"], ["Portland", "OR", "503"],
  ["Eugene", "OR", "541"], ["Boston", "MA", "617"], ["Providence", "RI", "401"], ["Portland", "ME", "207"],
  ["Burlington", "VT", "802"], ["Pittsburgh", "PA", "412"], ["Asheville", "NC", "828"], ["Juneau", "AK", "907"],
];
const STORES = [];
for (let i = 0; i < 40; i++) {
  const [city, state] = CITIES[i % CITIES.length];
  STORES.push({ store_id: `S${String(101 + i)}`, store_city: city, store_state: state });
}

const FIRST = ["Ava", "Noah", "Liam", "Emma", "Olivia", "Ethan", "Sofia", "Lucas", "Mia", "Mateo", "Isla", "Leo",
  "Zoe", "Kai", "Nora", "Owen", "Priya", "Arjun", "Hana", "Diego", "Elena", "Marcus", "Talia", "Jonah", "Ruth",
  "Felix", "Amara", "Theo", "Lena", "Omar", "Grace", "Caleb", "Ines", "Rohan", "Wren", "Silas", "Naomi", "Emil",
  "Clara", "Dev", "Maren", "Tobias", "Yuki", "Andre", "Freya", "Jalen", "Vera", "Simon", "Anika", "Cole"];
const LAST = ["Nguyen", "Patel", "Garcia", "Kim", "Olsen", "Murphy", "Rossi", "Tanaka", "Okafor", "Lindqvist",
  "Baker", "Santos", "Haddad", "Novak", "Fraser", "Delgado", "Iverson", "Mbeki", "Larsen", "Dubois", "Ortiz",
  "Walsh", "Sato", "Bergstrom", "Adeyemi", "Castillo", "Hughes", "Petrov", "Mwangi", "Sullivan", "Arroyo",
  "Halvorsen", "Bianchi", "Osei", "Kowalski", "Reid", "Vargas", "Lindgren", "Abbasi", "Thorne"];

const SIZES = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10, 10.5, 11, 11.5, 12, 13];
const RETURN_REASONS = ["Too small", "Too large", "Changed mind", "Defect", "Not as expected"];

// ---------- rows ----------
const customers = [];
const webOrders = [];
const storeSales = [];
const returns = [];
let orderSeq = 50001;
let txnSeq = 700001;
let returnSeq = 9001;

function addWebOrder(c, sku, size, days, { status } = {}) {
  const p = bySku[sku];
  const id = `WEB-${orderSeq++}`;
  const delivered = Math.max(days - between(3, 5), 0);
  webOrders.push({
    order_id: id, order_date: daysAgo(days), delivered_date: days >= 5 ? daysAgo(delivered) : "",
    email: c.email, first_name: c.first_name, last_name: c.last_name, sku, product_name: p.name,
    product_line: p.line, size: size ?? "", quantity: 1, unit_price: p.price,
    status: status ?? (days >= 5 ? "Delivered" : "Shipped"),
  });
  return id;
}

function addStoreSale(c, sku, size, days, { withEmail } = {}) {
  const p = bySku[sku];
  const id = `POS-${txnSeq++}`;
  const store = c.home_store;
  storeSales.push({
    txn_id: id, txn_date: daysAgo(days), store_id: store.store_id, store_city: store.store_city,
    customer_name: `${c.first_name[0]}. ${c.last_name}`, phone: c.phone,
    email: withEmail ?? chance(0.35) ? c.email : "", sku, product_name: p.name, product_line: p.line,
    size: size ?? "", quantity: 1, unit_price: p.price,
  });
  return id;
}

function addReturn(c, channel, originalId, sku, size, days, reason) {
  returns.push({
    return_id: `RET-${returnSeq++}`, channel, original_id: originalId, return_date: daysAgo(days),
    email: channel === "Web" ? c.email : "", phone: c.phone, sku, size: size ?? "", reason,
    refund_amount: bySku[sku].price,
  });
}

function makeCustomer(id, first, last, cityRow, overrides = {}) {
  const [city, state, area] = cityRow;
  const c = {
    customer_id: `C-${id}`, first_name: first, last_name: last,
    email: `${first}.${last}`.toLowerCase().replace(/[^a-z.]/g, "") + (overrides.emailSuffix ?? "") + "@example.com",
    phone: `${area}-555-${String(between(100, 9999)).padStart(4, "0")}`,
    city, state,
    home_store: STORES.find((s) => s.store_city === city && s.store_state === state),
    base_size: pick(SIZES.slice(2, 12)),
    snug_in_waterproof: chance(0.35),
    in_crm: true, member_since: daysAgo(between(60, 1400)),
    ...overrides,
  };
  customers.push(c);
  return c;
}

// ---------- the two demo customers (fully scripted) ----------
const maya = makeCustomer(10001, "Maya", "Chen", CITIES[0], {
  phone: "206-555-0142", base_size: 9, snug_in_waterproof: true, member_since: daysAgo(1120), hero: true,
});
// Five pairs of the road shoe in a 9, all kept: her size in non-waterproof models is settled.
for (const d of [1100, 870, 640, 410, 150]) addWebOrder(maya, "FF-RR", 9, d);
addWebOrder(maya, "FF-SJ", null, 620);
for (const d of [860, 500, 140]) addWebOrder(maya, "FF-MS", null, d);
// In a store, as "M. Chen" with a phone number and no email: she tried the waterproof boot half a
// size up from her road shoe, in a 9.5, and it was still too small, so she swapped it for a 10 and
// kept that one. The website, which only has her 9s, cannot know she needs a full size up.
const mayaBoot95 = addStoreSale(maya, "FF-CH", 9.5, 430, { withEmail: false });
addReturn(maya, "Store", mayaBoot95, "FF-CH", 9.5, 424, "Too small");
addStoreSale(maya, "FF-CH", 10, 424, { withEmail: false });
// Twelve days ago she ordered her first waterproof trail shoe online in her usual 9.
const mayaTrailOrder = addWebOrder(maya, "FF-TT", 9, 12);

const jordan = makeCustomer(10002, "Jordan", "Reyes", CITIES[5], {
  phone: "617-555-0187", base_size: 10, snug_in_waterproof: true, member_since: daysAgo(47), hero: true,
});
// One order, 47 days ago: outside the standard 30-day return window.
const jordanTrailOrder = addWebOrder(jordan, "FF-TT", 10, 47);

// ---------- everyone else ----------
const usedNames = new Set(["Maya Chen", "Jordan Reyes"]);
for (let i = 3; i <= 400; i++) {
  let first, last;
  do {
    first = pick(FIRST);
    last = pick(LAST);
  } while (usedNames.has(`${first} ${last}`) && usedNames.size < FIRST.length * LAST.length);
  const duplicateName = usedNames.has(`${first} ${last}`);
  usedNames.add(`${first} ${last}`);
  const c = makeCustomer(10000 + i, first, last, pick(CITIES), {
    emailSuffix: duplicateName ? String(i) : "",
    in_crm: chance(0.8), // one in five only ever shops in store and never joined the loyalty program
  });

  const purchases = chance(0.15) ? between(6, 12) : between(1, 5);
  let waterproofSizeLearned = false;
  for (let n = 0; n < purchases; n++) {
    const days = between(6, 1300);
    const inStore = !c.in_crm || chance(0.4);
    const product = chance(0.75) ? pick(SHOES) : pick(EXTRAS);
    let size = null;
    if (product.sized) {
      const needsHalfUp = product.waterproof && c.snug_in_waterproof;
      size = needsHalfUp && waterproofSizeLearned ? c.base_size + 0.5 : c.base_size;
    }
    const id = inStore ? addStoreSale(c, product.sku, size, days) : addWebOrder(c, product.sku, size, days);

    if (product.sized && product.waterproof && c.snug_in_waterproof && !waterproofSizeLearned) {
      // First waterproof pair in the usual size comes back as too small; the next one is half a size up.
      addReturn(c, inStore ? "Store" : "Web", id, product.sku, size, Math.max(days - between(3, 12), 0), "Too small");
      waterproofSizeLearned = true;
    } else if (chance(0.06)) {
      addReturn(c, inStore ? "Store" : "Web", id, product.sku, size, Math.max(days - between(3, 20), 0),
        pick(RETURN_REASONS.slice(1)));
    }
  }
}

// ---------- loyalty tier from net spend ----------
const returnedIds = new Set(returns.map((r) => r.original_id));
const spendByEmail = new Map();
const spendByPhone = new Map();
for (const o of webOrders) {
  if (!returnedIds.has(o.order_id)) spendByEmail.set(o.email, (spendByEmail.get(o.email) ?? 0) + o.unit_price);
}
for (const s of storeSales) {
  if (!returnedIds.has(s.txn_id)) spendByPhone.set(s.phone, (spendByPhone.get(s.phone) ?? 0) + s.unit_price);
}
for (const c of customers) {
  c.lifetime_spend = (spendByEmail.get(c.email) ?? 0) + (spendByPhone.get(c.phone) ?? 0);
  c.loyalty_tier = c.lifetime_spend >= 700 ? "Gold" : c.lifetime_spend >= 300 ? "Silver" : "Bronze";
  c.loyalty_points = c.lifetime_spend;
}

// ---------- write ----------
function toCsv(rows, columns) {
  const esc = (v) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [columns.join(","), ...rows.map((r) => columns.map((c) => esc(r[c])).join(","))].join("\n") + "\n";
}
const byDate = (key) => (a, b) => (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0);

mkdirSync(outDir, { recursive: true });
const files = {
  "products.csv": toCsv(PRODUCTS.map((p) => ({ ...p, product_name: p.name, product_line: p.line, unit_price: p.price })),
    ["sku", "product_name", "product_line", "unit_price", "sized", "waterproof", "blurb"]),
  "stores.csv": toCsv(STORES, ["store_id", "store_city", "store_state"]),
  "crm_contacts.csv": toCsv(customers.filter((c) => c.in_crm),
    ["customer_id", "first_name", "last_name", "email", "phone", "city", "state", "loyalty_tier", "loyalty_points", "member_since"]),
  "web_orders.csv": toCsv(webOrders.sort(byDate("order_date")),
    ["order_id", "order_date", "delivered_date", "email", "first_name", "last_name", "sku", "product_name", "product_line", "size", "quantity", "unit_price", "status"]),
  "store_sales.csv": toCsv(storeSales.sort(byDate("txn_date")),
    ["txn_id", "txn_date", "store_id", "store_city", "customer_name", "phone", "email", "sku", "product_name", "product_line", "size", "quantity", "unit_price"]),
  "returns.csv": toCsv(returns.sort(byDate("return_date")),
    ["return_id", "channel", "original_id", "return_date", "email", "phone", "sku", "size", "reason", "refund_amount"]),
};
for (const [name, body] of Object.entries(files)) writeFileSync(join(outDir, name), body);

const hero = (c, orderId) => ({
  customer_id: c.customer_id, name: `${c.first_name} ${c.last_name}`, email: c.email, phone: c.phone,
  loyalty_tier: c.loyalty_tier, lifetime_spend: c.lifetime_spend, trail_order_id: orderId,
});
const manifest = {
  as_of: asOf.toISOString().slice(0, 10),
  counts: {
    customers: customers.length, crm_contacts: customers.filter((c) => c.in_crm).length,
    web_orders: webOrders.length, store_sales: storeSales.length, returns: returns.length,
  },
  tiers: Object.fromEntries(["Gold", "Silver", "Bronze"].map((t) => [t, customers.filter((c) => c.loyalty_tier === t).length])),
  heroes: { maya: hero(maya, mayaTrailOrder), jordan: hero(jordan, jordanTrailOrder) },
};
writeFileSync(join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");

// The storefront's account page shows what the WEBSITE knows about each demo shopper: online orders only.
// Store purchases are deliberately absent, because joining them in is Data 360's job in the demo.
const shopperForWeb = (key, c) => ({
  key, customer_id: c.customer_id, first_name: c.first_name, last_name: c.last_name, city: c.city, state: c.state,
  loyalty_tier: c.loyalty_tier, loyalty_points: c.loyalty_points, member_since: c.member_since,
  online_orders: webOrders.filter((o) => o.email === c.email).sort(byDate("order_date")).reverse()
    .map(({ order_id, order_date, delivered_date, sku, product_name, size, unit_price, status }) =>
      ({ order_id, order_date, delivered_date, sku, product_name, size, unit_price, status })),
});
writeFileSync(join(here, "..", "web", "lib", "shoppers.generated.json"),
  JSON.stringify({ as_of: manifest.as_of, shoppers: [shopperForWeb("maya", maya), shopperForWeb("jordan", jordan)] }, null, 2) + "\n");
console.log(JSON.stringify(manifest, null, 2));
