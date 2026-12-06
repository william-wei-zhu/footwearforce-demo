#!/usr/bin/env node
// Clears what the assistant created during rehearsals, so every demo starts clean:
// exchanges, their cases, orders placed in chat, and any leftover per-message records.
//
//   node scripts/demo-reset.mjs            lists what would be deleted (changes nothing)
//   node scripts/demo-reset.mjs --apply    deletes it
//   node scripts/demo-reset.mjs --org ff   another org alias (default: ff)
//
// Generated history is never touched: orders are matched on the "Placed by AI Agent" checkbox,
// and cases only when an exchange points at them or the assistant's own user created them.

import { execFileSync } from "node:child_process";

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const org = args.includes("--org") ? args[args.indexOf("--org") + 1] : "ff";

const sf = (...a) => JSON.parse(execFileSync("sf", [...a, "-o", org, "--json"], { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 })).result;
const query = (q) => sf("data", "query", "-q", q).records;

const exchanges = query("SELECT Id, Name, Case__c, Case__r.CaseNumber FROM Exchange_Request__c ORDER BY Name");
const orders = query("SELECT Id, Order_Id__c, First_Name__c, Product_Name__c FROM Web_Order__c WHERE Created_By_Agent__c = true OR Placed_On_Website__c = true ORDER BY Order_Id__c");
const turns = query("SELECT Id FROM Agent_Turn__c");
const linked = new Set(exchanges.map((e) => e.Case__c).filter(Boolean));
// Cases the assistant opened: the ones its exchanges point at, plus any created by the agent's own user.
const cases = query("SELECT Id, CaseNumber, Subject, CreatedBy.Name FROM Case WHERE Origin = 'Web' ORDER BY CaseNumber").filter((c) => linked.has(c.Id) || c.CreatedBy?.Name === "FootwearForce Assistant");

const groups = [
  ["Exchange_Request__c", "exchanges", exchanges, (r) => r.Name],
  ["Web_Order__c", "orders placed in chat or on the website", orders, (r) => `${r.Order_Id__c} ${r.First_Name__c ?? ""} ${r.Product_Name__c ?? ""}`.trim()],
  ["Case", "cases", cases, (r) => `${r.CaseNumber} ${r.Subject ?? ""}`.trim()],
  ["Agent_Turn__c", "leftover per-message records", turns, () => null],
];

for (const [, label, rows, show] of groups) {
  console.log(`${rows.length} ${label}`);
  for (const r of rows) if (show(r)) console.log(`  ${show(r)}`);
}

if (!apply) {
  console.log("\nNothing was changed. Run again with --apply to delete these records.");
} else {
  for (const [object, label, rows] of groups) {
    for (const r of rows) sf("data", "delete", "record", "-s", object, "-i", r.Id);
    if (rows.length) console.log(`Deleted ${rows.length} ${label}.`);
  }
}
