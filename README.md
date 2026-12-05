# FootwearForce

FootwearForce is a working demo of Salesforce Data 360 and Agentforce, built around a fictional brand that sells waterproof running and hiking shoes online and in its own stores. A shopping assistant on the storefront answers each shopper using their full history across the loyalty program, the website and the stores, which Data 360 joins into one customer profile.

- Live site: https://footwearforce.space
- The brand, its stores, its customers and all of the data are fictional. Customer emails use `example.com`.

## The demo in short

Two signed-in shoppers send the assistant, an otter called Puddles, the same message: "My Trail Runners are too tight." Both bought the Tidewater Trail, but they get different answers, and both answers are correct for that shopper.

| Shopper | What the agent finds | What it does |
| --- | --- | --- |
| Maya Chen, Gold | She keeps size 9 in the Rainline Road road shoe, but a store receipt (matched only by phone number) shows she returned the waterproof Cedar Mid Hiker in 9.5 as too small and kept a 10. | Recommends 10 for the waterproof Tidewater Trail (website orders alone would suggest 9.5, which the "Data 360 unified profile" switch in the chat panel shows) and, when she says yes, creates a free exchange with express shipping plus a case on her record. |
| Jordan Reyes, Bronze | One web order with no other history, delivered more than 30 days ago. | Explains that the order is outside the 30-day Bronze window and offers to open a support case instead of promising an exchange. |

The return policy behind this is 30 days from delivery for Bronze, 45 for Silver and 90 for Gold, with free express exchanges for Gold.

Shoppers can also order in the chat, for example with "I'd like to order new trail runners". Puddles shows the matching products, proposes the shopper's size from their cross-channel history, shows an order review card, and places the order only after the shopper confirms. No payment is taken; the card says "Demo order. Nothing is charged."

## How it works

Data 360 is Salesforce's customer data platform; here it takes records from several sources and uses an identity resolution ruleset to decide which ones belong to the same person. Agentforce is Salesforce's agent platform: the agent is written in Agent Script, reached from outside Salesforce through the Agent API, and acts through Apex, which is Salesforce's server-side language.

```mermaid
flowchart LR
  B["Browser: Puddles chat"] -->|"POST /api/agent"| S["Next.js server on Vercel"]
  S -->|"Agent API session with customer_id and turn_key"| A["Agentforce agent"]
  A --> X["Apex actions"]
  X -->|"which records are this customer?"| D["Data 360 identity resolution"]
  X -->|"read history, create exchange, case or order"| C["CRM records"]
  X -->|"results under turn_key"| T["Agent_Turn__c"]
  S -->|"POST /services/apexrest/ff/turn"| T
  S -->|"reply, cards and steps"| B
```

One question, step by step:

1. The shopper types or speaks a question in the browser. Speech is turned into text by the browser's own speech recognition. The browser sends only the message and which demo shopper is signed in, and it holds no Salesforce keys.
2. The Next.js server route (`web/app/api/agent/route.ts`) validates the message, applies a per-IP rate limit and a daily cap, and looks up the customer id itself (Maya is `C-10001`).
3. The server signs in to Salesforce with OAuth client credentials through an External Client App (Salesforce's record for an outside app allowed to call its APIs), running as a narrowly permissioned agent user. It then opens an Agent API session with the customer id set as the agent's `customer_id` variable. For every message it also generates a one-time key and sends it as the `turn_key` variable.
4. The agent routes the question to one of four subagents (fit and exchanges, order status, loyalty, shopping) or to an off-topic one that turns it away politely.
5. The subagent calls Apex actions. `FF_CustomerHistory` asks Data 360 which source records belong to this customer by querying the unified link table, which takes about a tenth of a second. The matching rule links records on email or phone and turns 1,936 source records into 399 unified customers. For Maya it links 1 loyalty record, 10 web orders and 2 store receipts that carry only her phone number.
6. `FF_FitAdvisor` reads that history and recommends a size. If the shopper accepts an exchange, `FF_CreateExchange` checks the return window for their tier and creates an `Exchange_Request__c` record and a case on their contact, which the service team sees in Salesforce like any other record. For orders, `FF_BrowseProducts` lists the catalog, `FF_ReviewOrder` checks the product, size and quantity without writing anything, and `FF_PlaceOrder` creates a `Web_Order__c` record once the shopper confirms.
7. Each action records its result under the `turn_key` in a small `Agent_Turn__c` record. After the reply, the server reads that record once from `POST /services/apexrest/ff/turn` (it is deleted on read), checks every field in `web/lib/turn.ts` and turns it into cards and steps. The reply returns in about 5 to 8 seconds as text with those cards (a size card, order status, exchange, products, order review, order placed, loyalty profile or support case), a collapsed "How Puddles worked this out" line listing the actions that ran, and two or three suggested follow-up questions. If the read fails, the reply still shows as plain text. It is read aloud with Google Gemini text to speech, or with the browser's built-in voice if that is unavailable.

## What to look at on the live site

| Page | What it shows |
| --- | --- |
| Home (`/`) | Best sellers and the Puddles assistant panel, which sits on the left on wide screens, with an animated Puddles in its header, four starter questions, cards in the replies, a microphone and read-aloud. |
| Shop (`/shop`) and product pages | The fictional catalog. |
| Account (`/account`) | The signed-in shopper's online orders only. The store purchases are deliberately left out, since they are what Data 360 adds for the agent. |
| Insights (`/insights`) | Live figures read from Salesforce: where each customer shows up, sales by channel, too-small returns by shoe, spend per loyalty tier, what too-small returns cost, the agent check results, exchanges and orders made by the assistant, and Maya's and Jordan's unified profiles. If Salesforce does not answer, the page shows a saved copy and says so. |
| About (`/about`) | The architecture walk-through: headline numbers, the three-sources-to-one-customer diagram and the seven steps of one question. |
| Privacy (`/privacy`) and Settings (`/settings`) | A privacy note, and a page for choosing the light or dark theme and the demo shopper. |

Click the profile photo in the header to open the account page or switch between Maya and Jordan.

Two things are worth trying first:

- **With and without Data 360.** The chat panel has a "Data 360 unified profile" switch. As Maya, ask "My Trail Runners are too tight" with it off and Puddles suggests 9.5 from her website orders alone; turn it on and ask again, and Puddles recommends 10, because the unified profile includes the store receipts where she returned a 9.5 and kept a 10.
- **Agent checks.** `node scripts/agent-evals.mjs` sends ten set questions through the live storefront and checks which Salesforce actions ran, which size was advised and whether the guardrails held. The last saved run is shown on the Insights page, next to an estimate of what too-small returns cost.

## Repo layout

| Folder | Contents |
| --- | --- |
| `salesforce/` | Salesforce DX project: the agent, Apex classes and tests, custom objects and fields, permission sets, org settings and the External Client App metadata. |
| `data/` | `generate.mjs`, a seeded generator for the fictional source data, and its output in `data/out/`. |
| `scripts/` | `load-crm.mjs` and `load-history.mjs`, which load the generated CSV files into a Salesforce org, and `demo-reset.mjs`, which lists the records the assistant created during test chats and deletes them with `--apply`. |
| `web/` | The storefront: Next.js 16, React 19 and Tailwind 4, deployed on Vercel. |

The files most worth reading:

- `salesforce/force-app/main/default/aiAuthoringBundles/FootwearForce_Assistant/FootwearForce_Assistant.agent`: the agent in Agent Script, including the `customer_id` variable and the routing to subagents.
- `salesforce/force-app/main/default/classes/FF_CustomerHistory.cls`: the Data 360 query that finds a customer's linked records, with a fallback to matching on email and phone in Apex.
- `salesforce/force-app/main/default/classes/FF_CreateExchange.cls`: where the return policy is enforced.
- `salesforce/force-app/main/default/classes/FF_FitAdvisor.cls`: the size recommendation from cross-channel history.
- The other agent actions: `FF_GetCustomerSnapshot`, `FF_GetOrderStatus`, `FF_GetFitRecommendation` and `FF_OpenSupportCase`, with tests in `FF_AgentActionsTest`.
- The ordering actions: `FF_BrowseProducts`, `FF_ReviewOrder` and `FF_PlaceOrder`, with their shared checks in `FF_Shop` and tests in `FF_ShoppingTest`.
- `salesforce/force-app/main/default/classes/FF_Turn.cls`: records each action's result under the message's `turn_key` and serves it once to the site.
- `web/lib/turn.ts` (tested in `web/lib/turn.test.ts`) and `web/components/chat-cards.tsx`: the checks on those results and the cards drawn from them.
- `web/components/puddles.tsx`: the animated Puddles in the chat header.
- `salesforce/force-app/main/default/classes/FF_Insights.cls`: the read-only REST endpoint (`GET /services/apexrest/ff/insights`) behind the Insights page, tested in `FF_InsightsTest`.
- `web/lib/agentforce.ts` and `web/app/api/agent/route.ts`: the Agent API client and the chat endpoint.
- `web/lib/insights.ts`: the live Insights read, its 15-second cache and the saved-copy fallback.
- `web/lib/rate-limit.ts`, `web/lib/speech.ts` and `web/app/api/say/route.ts`: rate limiting, the daily caps and the signed read-aloud.
- `web/content/copy.json`: all of the site's wording, including the About and Insights text.

## Safeguards worth noting

- The shopper's identity reaches the agent only as the `customer_id` session variable set by the server. Every action reads it from that variable and never from chat text, so typing another customer's name changes nothing.
- The return policy is enforced in Apex, not in the prompt. `FF_CreateExchange` refuses an order outside the tier's window, so the agent cannot be talked into a late exchange. It also refuses orders that have not been delivered yet.
- An order is placed only after a review step and the shopper's confirmation. `FF_PlaceOrder` is available only after `FF_ReviewOrder` has run, takes its inputs from agent variables set by that review and never from chat text, checks everything again, allows a quantity of 1 to 3, and takes no payment.
- Cards in the chat are built only from action results that the site has checked field by field and from the site's own catalog (names, prices and pictures by SKU), never from the model's words. Card buttons simply send a normal chat message.
- Salesforce credentials and the Gemini key exist only as Vercel environment variables on the server. Nothing secret is in the browser or in this repo.
- Both server routes have a per-IP rate limit (12 requests a minute) and a daily cap across all visitors, and the daily budget is spent only right before the paid call.
- The read-aloud route only speaks text that the chat route signed. Each reply carries an HMAC pass, so the route cannot be used to speak arbitrary text.

## Running it yourself

This is an outline rather than a one-command install, because part of the org setup was done by hand in Setup or through the Data 360 API and is not captured in the repo.

1. Generate the data. `node data/generate.mjs` writes `data/out/` (crm_contacts, web_orders, store_sales, returns, products and stores CSV files plus `manifest.json`), and also refreshes the demo shoppers in `web/lib/shoppers.generated.json`. Add `--as-of YYYY-MM-DD` for a fixed date; the same date always gives the same files.
2. Deploy the Salesforce project from `salesforce/` to an org with Agentforce and Data 360 available (a Developer Edition org was used), for example with `sf project deploy start --target-org <alias>`, then publish and activate the agent.
3. Load the data with `node scripts/load-crm.mjs [alias]` and `node scripts/load-history.mjs [alias]`. Both default to the alias `ff`.
4. Do the setup that is not in the repo:
   - accept the Agentforce terms in Setup (the agent setting cannot be deployed until then);
   - create the Data 360 data streams for contacts, web orders, store sales and returns, and an identity resolution ruleset that matches on email or normalized phone, then run it;
   - create the agent user, assign it the `FootwearForce_Agent_Access` permission set and the Data Cloud user permission set (without the latter, `FF_CustomerHistory` silently falls back to the Apex join);
   - create or adjust the External Client App with client credentials enabled and running as the agent user, since the metadata in the repo points at the original org's user.
5. Run the storefront from `web/`: `npm install`, then `npm run dev`. `npm run build`, `npm run lint` and `npm test` are also available.
6. Set these environment variables (in Vercel for production, never committed):
   - `SF_INSTANCE_URL`, `SF_AGENT_ID`, `SF_CLIENT_ID`, `SF_CLIENT_SECRET`
   - `GEMINI_API_KEY`, optional, for read-aloud; without it the browser voice is used
   - `GEMINI_TTS_VOICE`, `GEMINI_TTS_MODEL`, `AGENT_DAILY_CAP` and `SPEECH_DAILY_CAP`, all optional

Without the Salesforce variables the chat answers that it is not connected, and the Insights page shows its saved copy.

## Known limits

- New CRM records reach Data 360 only after a data stream refresh and a matching run, and neither is scheduled in a Developer Edition org.
- Test chats create real exchange, case and order records in the org, which then show up on the Insights page. `node scripts/demo-reset.mjs` lists them and `node scripts/demo-reset.mjs --apply` deletes them.
- Orders placed in the chat are read straight from CRM by `FF_CustomerHistory` until Data 360 has matched them, and the action's data source line says so.
- The "How Puddles worked this out" view shows which actions ran and what they returned, not the model's reasoning between them.
- The rate limits are kept in memory per server instance, so they reset when the instance restarts.
- Asked "Who are you?", the agent gives a generic answer without naming Puddles.

---

Salesforce, Agentforce and Data 360 are trademarks of Salesforce, Inc. This is an independent demo and is not affiliated with or endorsed by Salesforce.

Built by William Zhu.
