#!/usr/bin/env node
// Loads data/out/crm_contacts.csv into Salesforce Contacts (upsert on Customer_Id__c).
//   node scripts/load-crm.mjs [org-alias]     default alias: ff
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const org = process.argv[2] ?? "ff";
const [header, ...rows] = readFileSync(join(root, "data/out/crm_contacts.csv"), "utf8").trim().split("\n");
const columns = header.split(",");
const rename = {
  customer_id: "Customer_Id__c", first_name: "FirstName", last_name: "LastName", email: "Email", phone: "Phone",
  city: "MailingCity", state: "MailingStateCode", loyalty_tier: "Loyalty_Tier__c", loyalty_points: "Loyalty_Points__c",
  member_since: "Member_Since__c",
};
// The org uses state and country picklists, so every row needs a country code next to its state code.
const out = [columns.map((c) => rename[c]).join(",") + ",MailingCountryCode", ...rows.map((r) => r + ",US")].join("\n") + "\n";
const file = join(mkdtempSync(join(tmpdir(), "ff-crm-")), "contacts.csv");
writeFileSync(file, out);
execFileSync("sf", ["data", "upsert", "bulk", "--sobject", "Contact", "--external-id", "Customer_Id__c",
  "--file", file, "--wait", "10", "--line-ending", "LF", "--target-org", org], { stdio: "inherit" });
