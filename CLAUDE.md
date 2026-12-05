# FootwearForce demo: project notes

A demo exploring Salesforce Data 360 and Agentforce. Fictional brand: FootwearForce, waterproof running and outdoor shoes for adults who run and hike in rainy places.

## Rules

- The repo is public. Never commit keys, tokens, org passwords or `.env` files. Salesforce credentials for the storefront live only in Vercel environment variables.
- All data is fictional. Customer emails use `example.com`.
- Commit as `William Zhu <wzhu1997@gmail.com>` (set in this repo's git config) or Vercel blocks the deploy.
- Storefront design uses William's Web App Building Standard as a reference (`../web-app-building-standard/SKILL.md`). Where Salesforce needs something different, Salesforce wins.
- Show William any storefront look in real Chrome before treating it as done.
- Check current Salesforce docs for each feature before building on it; these products change often.

## Orgs

- Demo org: a Developer Edition org, CLI alias `ff`. Build here. Agentforce and Data 360 were turned on by deploying `salesforce/force-app/main/default/settings/`. The agents setting (`Bot`) could not be deployed because it needs terms accepted in Setup.
- `william@williamzhu.ai` is a Starter trial that expires 2027-01-04 and has no Apex. Do not build there.

## The story the demo must tell

1. Three sources (CRM loyalty members, web orders, store sales) become one profile in Data 360. Maya Chen is "M. Chen" with only a phone number in store data.
2. Maya (Gold) says her Tidewater Trail in size 9 is too tight. The agent sees she keeps a 9 in the Rainline Road but exchanged the waterproof Cedar Mid Hiker from 9 to 9.5, recommends 9.5 and creates a free exchange.
3. Jordan (Bronze, order 47 days old) says the same thing and gets the out-of-window answer.
4. The exchange and case appear on Maya's record in Salesforce.

## Return policy (fictional, used by the agent)

- Bronze: 30 days from delivery.
- Silver: 45 days from delivery.
- Gold: 90 days from delivery, free exchanges with express shipping.

## Changelog

- 2026-12-04: Repo created. Data generator (`data/generate.mjs`) written. Domain footwearforce.space bought on Vercel.
- 2026-12-04: Developer Edition org connected as `ff`. Agentforce and Data 360 turned on. Contact loyalty fields, `Exchange_Request__c` and the `FootwearForce_Demo` permission set deployed. 328 loyalty members loaded with `scripts/load-crm.mjs` (the org uses state and country picklists, so rows carry `MailingStateCode` and `MailingCountryCode`).
- 2026-12-04: Storefront built in `web/` (Next.js 16, Tailwind 4, Montserrat, no component library). Pages: home, shop, product, account, about, privacy, settings. Assistant panel with example questions, microphone, read-aloud and a draggable width. `/api/agent` validates input, rate-limits per trusted IP and has a daily cap, and answers `not_connected` until the Salesforce agent exists. All wording lives in `web/content/copy.json` (written by an Opus subagent, facts checked against the data). Product photos, hero and four logo candidates were generated on Higgsfield with `gpt_image_2_6` (13.25 credits); raw files stay in gitignored `art/raw/`. The otter is the provisional logo until William picks one. Not done yet: the social preview image (waits on the logo choice), PostHog, the hidden technical walk-through page.
- The account page shows online orders only, on purpose: store purchases are what Data 360 adds for the agent.
- `web/lib/shoppers.generated.json` is written by `data/generate.mjs`; rerun the generator and redeploy to refresh order dates.
- 2026-12-04: Home intro shrunk to one slim row with the best sellers directly under it (William: real shoe sites open on the shoes, big words at the top are redundant). The rain photo moved below the shoes. The otter stays as the logo.
- 2026-12-04: Home intro row removed entirely (William: not that important). The page opens on Best sellers, and the label "Waterproof running footwear" moved to the footer. The sentence "Shoes and gear for running and hiking in the rain" is no longer shown anywhere.
- 2026-12-04: Rain photo banner removed from the home page (William asked), along with its component and image. The assistant section took its place, right under Best sellers. Home order is now: Best sellers, assistant, fit, loyalty tiers.
- 2026-12-04: Rain photo restored (William wanted it back), now placed after the assistant section. Home order: Best sellers, assistant, rain photo, fit, loyalty tiers.
