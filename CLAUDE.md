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
- 2026-12-04: Agent built and live in the org: `FootwearForce_Assistant` (Agent Script, in `salesforce/force-app/main/default/aiAuthoringBundles/`), published and activated as v1. Three subagents (fit and exchanges, order status, loyalty) plus off-topic. Five Apex actions (`FF_GetCustomerSnapshot`, `FF_GetOrderStatus`, `FF_GetFitRecommendation`, `FF_CreateExchange`, `FF_OpenSupportCase`) with 8 passing tests. Checked live with `sf agent preview --use-live-actions`: Maya gets 9.5 and a free express exchange, Jordan gets the out-of-window answer and an optional support case, and Jordan's session cannot act as Maya.
- The signed-in shopper reaches the agent as the session variable `customer_id` (for example `C-10001`). Every action takes it from that variable, never from chat text. In preview: `--context-variables customer_id=C-10001`.
- Policy is enforced in Apex, not in the prompt: `FF_CreateExchange` refuses orders outside the window. Exchanges inside the window cost $7.95 with standard shipping for Bronze and Silver (a number invented here for the demo; the site only states the Gold terms).
- Web orders, store sales and returns are loaded into custom objects (`Web_Order__c`, `Store_Sale__c`, `Return__c`) with `scripts/load-history.mjs`. They stand in for the e-commerce and store systems. `FF_CustomerHistory` is the only class that reads them, and today it joins them in Apex on email and phone. Data 360 is NOT doing the unifying yet; every action returns a `dataSource` line that says so. Switching to the Data 360 unified profile means changing `FF_CustomerHistory.load()` only.
- The org has 5 MB of record storage and about 2,130 records in it, so there is little room for more.
- The agent runs as `agent.user.6b7d86900ed4@agentforce.com` (made with `sf org create agent-user`), with the `FootwearForce_Agent_Access` permission set. It needs object read access even though the Apex runs without sharing; without it the actions fail with "sObject type 'Contact' is not supported".
- Agent Script reference used: github.com/forcedotcom/sf-skills (`skills/agentforce-generate`, and the `_vendored` references under `skills/agentforce-bot-upgrade`).
- Not done yet: the storefront still answers "not connected". It needs an External Client App (client credentials) for the Agent API and the keys in Vercel.
- 2026-12-04: Storefront wired to the Agent API (`web/lib/agentforce.ts`, `web/app/api/agent/route.ts`): client credentials token, a session per conversation, the shopper passed as the `customer_id` variable. NOT yet proven end to end, because the consumer key and secret are not in Vercel. External Client App `FootwearForce Storefront` was created in Setup (scopes api, sfap_api, chatbot_api; client credentials on; JWT tokens on) and its policy runs as the agent user, not the admin. Vercel already has `SF_INSTANCE_URL` and `SF_AGENT_ID`; William adds `SF_CLIENT_ID` and `SF_CLIENT_SECRET` himself (Claude does not handle the secret). If the Agent API ignores `customer_id`, the variable may need to be marked settable by API in Agentforce Builder.
- 2026-12-04: The live site now talks to the agent end to end (checked on footwearforce.space as Maya and Jordan; Maya's "yes please" created a real exchange and case, which were then deleted). Two fixes were needed: `customer_id` must be declared `visibility: "External"` in the Agent Script or the Agent API rejects it with `InternalVariableMutationAttemptException`; and the order lookup now returns the shopper's first name, because the agent invented one ("Sam") when it had none. Agent is at v3.
- `sf agent activate` hangs with no output when more than one inactive version exists; always pass `--version N`.
- Test conversations as Maya create real exchange and case records. Delete them afterwards until `demo:reset` exists.
- 2026-12-04: Data 360 loading done by API (William chose to keep all 1,936 records). CRM streams `Web_Order_FF`, `Store_Sale_FF`, `Return_FF` created with `POST /ssot/data-streams` (type SFDC), plus the existing `Contact_Home`; refresh with `POST /ssot/data-streams/{name}/actions/run` (queues for about 15 minutes). Formula fields `Party_Id__c` and `Phone_E164__c` give the matching keys. A mapping must map the DLO primary key, so every order and receipt row is its own Individual with its own contact points. Identity resolution ruleset `ff` (id `1irfj000000mhviAAA`, email or E164 phone; enum spelling is `ExactNormalized` / `LastUpdated`) is published; link object `UnifiedLinkssotIndividualFf__dlm`. Max 4 matching runs per day. Not done yet: verify Maya's unified profile, calculated insights, switch `FF_CustomerHistory.load()` to Data 360.
- 2026-12-04: Data 360 now does the customer matching for the agent. The first matching run merged 1,936 source records into 399 unified customers; Maya is 1 loyalty record + 10 web orders + 2 store receipts. `FF_CustomerHistory.load()` asks Data 360 (`ConnectApi.CdpQuery.querySql` on `UnifiedLinkssotIndividualFf__dlm`, about 0.1 s) which source records belong to the contact, then reads their details by record id. It falls back to the old email/phone join in Apex if Data 360 gives no answer, and `source` says which happened. Checked on the live site as Maya and Jordan, with the agent user's debug log showing the Data 360 path.
- The agent user needs the `Data Cloud User` permission set (`GenieUserEnhancedSecurity`, assigned by hand, not in the repo). Without it the query fails with "This feature is not currently enabled for this user" and the code silently falls back.
- New CRM records reach Data 360 only after a stream refresh and a matching run, neither of which is scheduled in a Developer Edition.
- 2026-12-04: Read-aloud now uses Gemini text to speech (William: the browser voice was "crappy"). Ported from Product Case: `web/lib/speech.ts` (server, model `gemini-3.8-flash-lite-tts`, voice from `GEMINI_TTS_VOICE`, default Aoede), `web/lib/audio.ts` (cuts the buzz and clicks), `web/app/api/say/route.ts`, `web/lib/voice.ts` (browser player). `/api/agent` returns a `speech` pass (an HMAC of the reply, key derived from `SF_CLIENT_SECRET`), and `/api/say` only speaks text that carries its pass. Falls back to the browser voice when `GEMINI_API_KEY` is missing or the call fails. Google Cloud project `footwearforce-demo` was created with the Gemini API on (no billing linked). William creates the key and adds `GEMINI_API_KEY` to Vercel himself. NOT yet heard working: needs the key, then a voice pick in Chrome.
- 2026-12-04: Storefront restyled from cartoon to modern (William, with kizik.com as inspiration; approved in Chrome before pushing): white paper, hairline rules, square corners, Inter with uppercase headings, flat buttons, frameless product photos, a slim pine announcement bar. Pine green and rain-jacket yellow stay as the brand colours.
- The otter mascot is now the assistant, named Puddles (panel header, "Ask Puddles" buttons, greeting, and the agent's own instructions, agent v4). The chat panel starts open on wide screens and remembers if the visitor closed it (`ff-assistant` in local storage); on phones it starts closed.
- Known gap: asked "Who are you?", the agent answers generically without saying "Puddles" (the off-topic subagent handles it).
- 2026-12-04: Chat changes William asked for: three starter questions; two or three follow-up suggestions under each reply (`web/lib/suggest.ts`, chosen in the browser from the reply's words, with tests); read-aloud is on by default and remembered (`ff-voice`); profile photos for Maya and Jordan (`web/public/images/shopper-*.jpg`, generated on Higgsfield with `gpt_image_2_6`, two images) shown in the chat and beside the shopper picker, which now sits at the far right of the header. The header's "Ask Puddles" button shows only while the panel is closed.
- William found the hairline rules hard to see: `--line` is now a dark ink line, and cards and buttons use 1.5px borders. Keep lines strong.
- 2026-12-04: About page gained a technical architecture diagram (`web/components/architecture.tsx`, plain boxes fed from `copy.about.architecture`), a tech stack table, a "How Salesforce is integrated" list and a link to the public repo. The numbers in it (1,936 records, 399 unified customers, five actions, four streams) must be updated if the data or agent changes. Claude wrote these labels and short paragraphs directly; they have not been through the Opus writing pass.
