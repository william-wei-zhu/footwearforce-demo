#!/usr/bin/env node
// Loads web orders, store sales and returns from data/out/ into the org's custom objects
// (upsert on each file's id column, so it is safe to run again).
//   node scripts/load-history.mjs [org-alias]     default alias: ff
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const org = process.argv[2] ?? "ff";
const dir = mkdtempSync(join(tmpdir(), "ff-history-"));
// A column becomes a field by capitalising each word; the few exceptions are listed per file.
const field = (c) => c.split("_").map((w) => w[0].toUpperCase() + w.slice(1)).join("_") + "__c";
const FILES = [
  { csv: "web_orders.csv", sobject: "Web_Order__c", id: "order_id", rename: { sku: "SKU__c" } },
  { csv: "store_sales.csv", sobject: "Store_Sale__c", id: "txn_id", rename: { sku: "SKU__c" } },
  { csv: "returns.csv", sobject: "Return__c", id: "return_id", rename: { sku: "SKU__c" } },
];
for (const f of FILES) {
  const [header, ...rows] = readFileSync(join(root, "data/out", f.csv), "utf8").trim().split("\n");
  const columns = header.split(",");
  const idAt = columns.indexOf(f.id);
  const head = ["Name", ...columns.map((c) => f.rename[c] ?? field(c))].join(",");
  const body = rows.map((r) => r.split(",")[idAt] + "," + r);
  const file = join(dir, f.csv);
  writeFileSync(file, [head, ...body].join("\n") + "\n");
  console.log(`${f.sobject}: ${rows.length} rows`);
  execFileSync("sf", ["data", "upsert", "bulk", "--sobject", f.sobject, "--external-id", f.rename[f.id] ?? field(f.id),
    "--file", file, "--wait", "10", "--line-ending", "LF", "--target-org", org], { stdio: "inherit" });
}
