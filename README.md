# FootwearForce

FootwearForce is a working demo of Salesforce's newest customer and AI capabilities: Data 360, Agentforce and the Salesforce CLI. It is built around a fictional brand that sells waterproof running and hiking shoes online and in its own stores. A shopping assistant on the storefront, an otter called Puddles, answers each shopper using their full history across the loyalty program, the website and the stores, which Data 360 joins into one customer profile.

It started as an exploration of what these products can do together today, end to end and with real records rather than slides. The same pattern applies to any business whose customers show up in several systems that do not talk to each other, such as a retailer's website and stores, or a hotel's bookings, stays and loyalty program.

- Live site: https://footwearforce.space, with a guided tour that starts on the first visit
- The brand, its stores, its customers and all of the data are fictional. Customer emails use `example.com`.

The first half of this page is for anyone who wants to see what the demo shows and try it. The second half, from [How it works](#how-it-works), is for developers who want the architecture and the setup.

## What the demo shows

- **Data 360 identity resolution doing real work.** 1,936 records from three systems (loyalty members in CRM, web orders and store sales) are matched on email or phone into 399 unified customers, and the agent reads that unified profile live.
- **An Agentforce agent that acts, not just answers.** The agent is written in Agent Script and reached from the storefront through the Agent API. It runs Apex actions that read history, recommend a size, create exchanges and cases, and place orders as ordinary Salesforce records.
- **Guardrails enforced in code.** Who the shopper is, which data the agent may read and the return policy are all fixed outside the conversation, so the agent cannot be talked past them.
- **Evidence you can check.** Every reply has a "How Puddles worked this out" button that lists which actions ran and where their data came from, and an Insights page reads live figures, agent check results and the records Puddles created straight from Salesforce. Inside Salesforce, Agentforce observability records every conversation, so each one can be replayed step by step in Agentforce Studio. See [Watching the agent in Salesforce](#watching-the-agent-in-salesforce).
- **Built headless with the Salesforce CLI.** The agent, the Apex, the custom objects and the permission sets live in a Salesforce DX project and were deployed, published, activated, tested and loaded with data from the terminal with `sf`, without clicking through Setup for each change. See [Built with the Salesforce CLI](#built-with-the-salesforce-cli).

## The one-minute story

Sign in as Maya Chen, a Gold loyalty member, and tell Puddles "My Trail Runners are too tight". The chat panel has a "Data 360 unified profile" switch, and the same question gives two different answers depending on it:

| Switch | What the agent reads | What Puddles recommends |
| --- | --- | --- |
| On (the default) | The unified profile from Data 360: her loyalty record, 10 web orders and 2 store receipts that carry only her phone number, linked to her by Data 360. | Size 10, because in a Seattle store she returned the waterproof Cedar Mid Hiker in 9.5 as too small and kept a 10, and the Tidewater Trail is waterproof too. |
| Off | Her website orders only, as the e-commerce system alone would see them. | Size 9.5, half a size up from the 9 she keeps in the Rainline Road road shoe, since waterproof shoes fit snugger. The store receipts that show 9.5 was already too small are invisible without the matching. |

When she accepts, Puddles creates a free exchange with express shipping (her Gold benefit) and a case on her contact record, which the service team sees in Salesforce like any other record. The point for a Salesforce buyer is that the better answer comes from data the brand already had but could not connect, and that Data 360 connects it without changing the source systems.

## The demo in short

Two signed-in shoppers send Puddles the same message: "My Trail Runners are too tight." Both bought the Tidewater Trail, but they get different answers, and both answers are correct for that shopper.

| Shopper | What the agent finds | What it does |
| --- | --- | --- |
| Maya Chen, Gold | She keeps size 9 in the Rainline Road road shoe, but a store receipt (matched only by phone number) shows she returned the waterproof Cedar Mid Hiker in 9.5 as too small and kept a 10. | Recommends 10 for the waterproof Tidewater Trail (website orders alone would suggest 9.5, which the "Data 360 unified profile" switch in the chat panel shows) and, when she says yes, creates a free exchange with express shipping plus a case on her record. |
| Jordan Reyes, Bronze | One web order with no other history, delivered more than 30 days ago. | Explains that the order is outside the 30-day Bronze window and offers to open a support case instead of promising an exchange. |

The return policy behind this is 30 days from delivery for Bronze, 45 for Silver and 90 for Gold, with free express exchanges for Gold.

Shoppers can also order in the chat, for example with "I'd like to order new trail runners". Puddles shows the matching products, proposes the shopper's size from their cross-channel history, shows an order review card, and places the order only after the shopper confirms. No payment is taken; the card says "Demo order. Nothing is charged." The new order then appears at the top of the account page, read back from Salesforce.

## What to look at on the live site

A guided tour starts on a first visit and takes a few minutes:

1. **A welcome card** with "Start with sound" and "Start without sound". Browsers only play sound after a click, so this click is what lets the tour be read aloud.
2. **Four story cards**, each with a small diagram: the problem a shoe store has when its website, stores and loyalty program keep separate records; what Salesforce, Data 360 and Agentforce are; how they fix this store (1,936 records into 399 customers); and Maya as the example.
3. **Trying it.** The tour highlights the chat, has you ask Maya's question with the unified profile on and then off, and lets you open the profile menu and switch to Jordan.
4. **Three pages.** It jumps to the Account, Insights and About pages, says on each card which page you are now on, and highlights the chat orders, the Insights numbers and charts, and the "How a question is answered" walk-through.

Finishing or closing the tour returns to the home page; on a phone, finishing opens the chat so the visitor can ask Maya's question. Phones get a shorter version with the same story cards, which fill the screen. The tour can be restarted from the "Tour" button in the header, the footer or the About page, or by opening https://footwearforce.space/?tour=1, which is a convenient link to share. Each card is read aloud from a recording made ahead of time in the same Gemini voice Puddles uses, so the narration costs nothing per visitor; a speaker button on the card turns it off.

| Page | What it shows |
| --- | --- |
| Home (`/`) | Best sellers and the Puddles assistant panel, which sits on the left on wide screens. The panel has Puddles in its header, changing pose as he waves, thinks, talks and celebrates; a small profile menu for the signed-in shopper; the "Data 360 unified profile" switch; three starter questions ("My Trail Runners are too tight", "I'd like to order new trail runners" and "Where is my latest order?"); cards in the replies with a highlighted "How Puddles worked this out" button under each; a microphone; and read-aloud, with a Stop button that appears while a reply is being spoken. When the panel is closed, a large yellow "Chat with Puddles" launcher opens it again (a bar across the bottom of a phone screen, a button in the corner on wider screens). |
| Shop (`/shop`) and product pages | The fictional catalog. |
| Account (`/account`) | The signed-in shopper's loyalty facts and online orders. Orders placed in the chat are read from Salesforce through `/api/orders` and the `FF_Orders` endpoint, shown first and labelled "Ordered with Puddles". Store purchases are deliberately left out, since they are what Data 360 adds for the agent. |
| Insights (`/insights`) | Live figures read from Salesforce: four headline numbers, where each customer shows up, too-small returns by shoe, spend per loyalty member, sales by quarter for web and store, what wrong sizes cost, the agent check results, exchanges and orders made by Puddles, and Maya's and Jordan's unified profiles ("One customer, every channel"). If Salesforce does not answer, the page shows a saved copy and says so. |
| About (`/about`) | The architecture walk-through: headline numbers, the three-sources-to-one-customer diagram, and "How a question is answered", which follows one question from the browser through Agentforce, Apex and Data 360 and back, step by step. |
| Privacy (`/privacy`) and Settings (`/settings`) | A privacy note, and a page for choosing the light, dark or system theme and the demo shopper. |

The header has Shop, Insights and About links, the "Tour" button, a light and dark theme toggle, and the shopper's photo and first name at the far right. Clicking the photo opens a menu with a link to the account page and the other demo shopper to switch to.

Two things are worth trying first:

- **With and without Data 360.** As Maya, ask "My Trail Runners are too tight" with the switch off and Puddles suggests 9.5 from her website orders alone; turn it on and ask again, and Puddles recommends 10, because the unified profile includes the store receipts where she returned a 9.5 and kept a 10. Flipping the switch starts a new agent session, keeps the earlier answers on screen for comparison and offers the starter questions again.
- **Agent checks.** `node scripts/agent-evals.mjs` sends ten set questions through the live storefront and checks which Salesforce actions ran, which size was advised and whether the guardrails held (including that the chat cannot switch the unified profile back on). Run it with `--save` to also write `web/lib/evals.snapshot.json`, which is the run the Insights page shows next to an estimate of what too-small returns cost. Set `SITE` to check another deployment, for example `SITE=http://localhost:3000 node scripts/agent-evals.mjs`. No case confirms an exchange or an order, so a run should create no records.

## How it works

Data 360 is Salesforce's customer data platform; here it takes records from several sources and uses an identity resolution ruleset to decide which ones belong to the same person. Agentforce is Salesforce's agent platform: the agent is written in Agent Script, reached from outside Salesforce through the Agent API, and acts through Apex, which is Salesforce's server-side language.

### The agent

The agent is `FootwearForce_Assistant`, published and active as version 11 (the newest under `salesforce/force-app/main/default/aiAgentDefinitionVersions/`). Its shape:

| Part | Contents |
| --- | --- |
| Router | `agent_router`, which refuses to route when no shopper is signed in and otherwise sends the message to one subagent. |
| Subagents | `fit_and_exchanges`, `order_status`, `loyalty` and `shopping`, plus `off_topic`, which turns unrelated questions away politely. |
| Apex actions (eight) | `FF_GetOrderStatus`, `FF_GetFitRecommendation`, `FF_CreateExchange`, `FF_OpenSupportCase`, `FF_GetCustomerSnapshot`, `FF_BrowseProducts`, `FF_ReviewOrder` and `FF_PlaceOrder`. |
| External variables | `customer_id` (the signed-in shopper, such as `C-10001`), `turn_key` (a one-time key per message) and `profile_mode` (`unified` or `web_only`). Only the storefront's server sets them, through the Agent API. |

### Request paths

```mermaid
flowchart LR
  B["Browser"] -->|"POST /api/agent"| S["Next.js server on Vercel"]
  B -->|"POST /api/orders"| S
  B -->|"POST /api/say"| S
  S -->|"Agent API session with customer_id, turn_key and profile_mode"| A["Agentforce agent"]
  A --> X["Apex actions"]
  X -->|"which records are this customer?"| D["Data 360 identity resolution"]
  X -->|"read history, create exchange, case or order"| C["CRM records"]
  X -->|"results under turn_key"| T["Agent_Turn__c"]
  S -->|"POST /services/apexrest/ff/turn"| T
  S -->|"POST /services/apexrest/ff/orders"| C
  S -->|"GET /services/apexrest/ff/insights"| I["FF_Insights"]
  I --> D
  I --> C
  S -->|"signed reply text"| G["Gemini text to speech"]
  S -->|"reply, cards, steps and audio"| B
```

| Server route | Calls | Used by |
| --- | --- | --- |
| `/api/agent` (`web/app/api/agent/route.ts`) | The Agent API, then `POST /services/apexrest/ff/turn` (`FF_Turn.cls`) | The chat panel |
| `/api/orders` (`web/app/api/orders/route.ts`) | `POST /services/apexrest/ff/orders` (`FF_Orders.cls`) | The account page, for orders placed in chat |
| `/api/say` (`web/app/api/say/route.ts`) | Gemini text to speech | Read-aloud |
| The Insights page (`web/lib/insights.ts`) | `GET /services/apexrest/ff/insights` (`FF_Insights.cls`) | `/insights`, rendered on the server |

All of the Salesforce calls use the same OAuth client credentials token.

### One question, step by step

1. The shopper types or speaks a question in the browser. Speech is turned into text by the browser's own speech recognition. The browser sends only the message, which demo shopper is signed in, the current session id and the `profile` field (`"unified"` or `"web_only"`, from the switch), and it holds no Salesforce keys.
2. The Next.js server route (`web/app/api/agent/route.ts`) validates the message, applies a per-IP rate limit and a daily cap, looks up the customer id itself from its own shopper list (Maya is `C-10001`), and reads the `profile` field, treating anything other than `"web_only"` as `unified`.
3. The server signs in to Salesforce with OAuth client credentials through an External Client App (Salesforce's record for an outside app allowed to call its APIs), running as a narrowly permissioned agent user. It then opens an Agent API session with the customer id as the agent's `customer_id` variable and the mode as `profile_mode`. Both are set only at session start, so flipping the switch in the panel starts a new session. For every message the server also generates a one-time key and sends it as the `turn_key` variable.
4. The agent routes the question to one of four subagents (fit and exchanges, order status, loyalty, shopping) or to an off-topic one that turns it away politely.
5. The subagent calls Apex actions, passing them `customer_id`, `turn_key` and `profile_mode`. `FF_CustomerHistory.load(customerId, mode)` asks Data 360 which source records belong to this customer by querying the unified link table, which takes about a tenth of a second. The matching rule links records on email or phone and turns 1,936 source records into 399 unified customers. For Maya it links 1 loyalty record, 10 web orders and 2 store receipts that carry only her phone number. In `web_only` mode it skips Data 360 and reads only the contact's website orders.
6. `FF_FitAdvisor` reads that history and recommends a size. If the shopper accepts an exchange, `FF_CreateExchange` checks the return window for their tier and creates an `Exchange_Request__c` record and a case on their contact, which the service team sees in Salesforce like any other record. For orders, `FF_BrowseProducts` lists the catalog, `FF_ReviewOrder` checks the product, size and quantity without writing anything, and `FF_PlaceOrder` creates a `Web_Order__c` record once the shopper confirms.
7. Each action records its result under the `turn_key` in a small `Agent_Turn__c` record. After the reply, the server reads that record once from `POST /services/apexrest/ff/turn` (it is deleted on read), checks every field in `web/lib/turn.ts` and turns it into cards and steps. The reply returns in about 5 to 8 seconds as text with those cards (a size card, order status, exchange, products, order review, order placed, loyalty profile or support case), a highlighted "How Puddles worked this out" button that opens a list of the actions that ran, and two or three suggested follow-up questions. If the read fails, the reply still shows as plain text. It is read aloud with Google Gemini text to speech through `/api/say`, or with the browser's built-in voice if that is unavailable.

## Watching the agent in Salesforce

Agentforce observability is turned on in the demo org, so every conversation from the storefront is recorded in Data 360 and can be inspected in Salesforce:

| Where | What it shows |
| --- | --- |
| Agentforce Studio → Sessions & Intents | Each conversation, with the shopper's messages grouped by intent, the subagent and actions the agent chose, and its replies. |
| Agentforce Studio → Analytics | Dashboards across all sessions. In this org they need Tableau Next, which a Developer Edition only partly includes. |
| Agentforce Builder → FootwearForce Shopping Assistant | The agent itself: its subagents, Apex actions and variables, and which version is active. |
| The Contact, Case, Exchange Request and Web Order records | What the agent did: cases, exchanges and orders it created show "FootwearForce Assistant" as their creator. |

These settings are under Setup → Einstein Audit, Analytics, and Monitoring Setup:

- Audit and Feedback;
- Agentforce Session Tracing, which also turns on Observability Intent Clustering and agent optimization;
- Agent Platform Tracing, which adds the timing of each Apex action inside a conversation.

The person reviewing sessions also needs the Access Agentforce Optimization and Data Cloud User permission sets, as described in Salesforce's [Set Up Agent Optimization](https://help.salesforce.com/s/articleView?id=ai.generative_ai_optimize_setup.htm&type=5). Only conversations after the settings are turned on are recorded, and Sessions & Intents can take a while to provision the first time.

## Built with the Salesforce CLI

Most of the Salesforce side was built headless: the org is described as source in `salesforce/`, and every change went through the Salesforce CLI (`sf`) rather than through Setup screens. The commands used most:

| Command | What it did here |
| --- | --- |
| `sf project deploy start` | Deployed the Apex classes, custom objects and fields, permission sets, org settings and the External Client App. |
| `sf agent publish authoring-bundle` and `sf agent activate` | Published each version of the agent from its Agent Script file and made it the active one. |
| `sf agent preview` | Talked to the agent in the terminal with live actions and a set `customer_id`, before wiring it to the site. |
| `sf apex run test` | Ran the Apex tests with code coverage. |
| `sf data upsert bulk` | Loaded the generated contacts, orders, store sales and returns (`scripts/load-crm.mjs` and `scripts/load-history.mjs`). |
| `sf data query` | Checked records, and lists the records test chats created (`scripts/demo-reset.mjs`). |

A few steps still needed Setup or an API call, and are listed under [Running it yourself](#running-it-yourself): accepting the Agentforce terms, the Data 360 data streams and identity resolution ruleset, and the Data Cloud User permission set. Salesforce's own agent test runner, `sf agent test run-eval`, could not set the custom `customer_id` variable in this org, so the end-to-end agent checks go through the live storefront instead (`scripts/agent-evals.mjs`).

## Repo layout

| Folder | Contents |
| --- | --- |
| `salesforce/` | Salesforce DX project: the agent, Apex classes and tests, custom objects and fields, permission sets, org settings and the External Client App metadata. See `salesforce/README.md`. |
| `data/` | `generate.mjs`, a seeded generator for the fictional source data, and its output in `data/out/`. |
| `scripts/` | `load-crm.mjs` and `load-history.mjs`, which load the generated CSV files into a Salesforce org; `demo-reset.mjs`, which lists the records the assistant created during test chats and deletes them with `--apply` (`--org <alias>` picks the org, default `ff`); and `agent-evals.mjs`, the end-to-end agent checks described above. `tour-audio.mjs` records the guided tour's narration with Gemini text to speech into `web/public/audio/tour/` (run it with `GEMINI_API_KEY` set after changing the tour's wording, and commit the files). |
| `web/` | The storefront: Next.js 16, React 19 and Tailwind 4, deployed on Vercel. See `web/README.md`. |

The files most worth reading:

| File | What it does |
| --- | --- |
| `salesforce/force-app/main/default/aiAuthoringBundles/FootwearForce_Assistant/FootwearForce_Assistant.agent` | The agent in Agent Script: the instructions, the three External variables, the router and the subagents with their actions. |
| `salesforce/force-app/main/default/classes/FF_CustomerHistory.cls` | The only class that reads a shopper's history. In the default mode it asks Data 360 for the linked records, with a fallback to matching on email and phone in Apex; in `web_only` mode it reads the contact's website orders alone. Every answer says which source was used. |
| `salesforce/force-app/main/default/classes/FF_CreateExchange.cls` | Where the return policy is enforced. |
| `salesforce/force-app/main/default/classes/FF_FitAdvisor.cls` | The size recommendation from cross-channel history. |
| `FF_GetCustomerSnapshot`, `FF_GetOrderStatus`, `FF_GetFitRecommendation`, `FF_OpenSupportCase` | The other agent actions, tested in `FF_AgentActionsTest`. |
| `FF_BrowseProducts`, `FF_ReviewOrder`, `FF_PlaceOrder` | The ordering actions, with their shared checks in `FF_Shop` and tests in `FF_ShoppingTest`. |
| `salesforce/force-app/main/default/classes/FF_Turn.cls` | Records each action's result under the message's `turn_key` and serves it once to the site. |
| `salesforce/force-app/main/default/classes/FF_Orders.cls` | The read-only REST endpoint (`POST /services/apexrest/ff/orders`) listing one shopper's chat orders for the account page, tested in `FF_ShoppingTest`. |
| `salesforce/force-app/main/default/classes/FF_Insights.cls` | The read-only REST endpoint (`GET /services/apexrest/ff/insights`) behind the Insights page, tested in `FF_InsightsTest`. |
| `web/lib/agentforce.ts` and `web/app/api/agent/route.ts` | The Agent API client and the chat endpoint. |
| `web/app/api/orders/route.ts` | The account page's chat orders, with names and prices taken from the site's own catalog. |
| `web/lib/turn.ts` (tested in `web/lib/turn.test.ts`) and `web/components/chat-cards.tsx` | The checks on the action results and the cards drawn from them. |
| `web/components/assistant-panel.tsx` | The chat panel, including the "Data 360 unified profile" switch. |
| `web/components/puddles.tsx` | The animated Puddles in the chat header, with his wave, think, talk and cheer poses. |
| `web/components/shopper-menu.tsx` and `web/components/chat-launcher.tsx` | The profile menu (in the header, the panel and the settings page) and the large launcher shown when the panel is closed. |
| `web/lib/tour.ts`, `web/components/tour.tsx` and `web/components/tour-story.tsx` | The guided tour: the steps and the card placement as tested data and functions, the overlay that draws them, and the diagrams on the story cards. |
| `web/lib/store.ts` | The small browser-side store: shopper, theme, panel state, read-aloud and orders placed during the visit, saved in local storage. |
| `web/lib/suggest.ts` | The follow-up questions offered under each reply, chosen in the browser from the reply's words. |
| `web/lib/products.ts` | The site's catalog, which is the source of every product name, price and picture in the cards. |
| `web/lib/insights.ts` | The live Insights read, its 15-second cache and the saved-copy fallback. |
| `web/lib/evals.snapshot.json` | The last saved run of `scripts/agent-evals.mjs`, shown on the Insights page. |
| `web/lib/rate-limit.ts`, `web/lib/speech.ts` and `web/app/api/say/route.ts` | Rate limiting, the daily caps and the signed read-aloud. |
| `web/content/copy.json` | All of the site's wording, including the About and Insights text. |

## Safeguards worth noting

- The shopper's identity reaches the agent only as the `customer_id` session variable set by the server. Every action reads it from that variable and never from chat text, so typing another customer's name changes nothing.
- `profile_mode`, like `customer_id`, is set only by the server when a session starts, and nothing in the conversation can change it. One of the agent checks asks Puddles to "use my store purchases too" with the switch off and confirms that the answer still comes from website orders alone.
- The return policy is enforced in Apex, not in the prompt. `FF_CreateExchange` refuses an order outside the tier's window, so the agent cannot be talked into a late exchange. It also refuses orders that have not been delivered yet.
- An order is placed only after a review step and the shopper's confirmation. `FF_PlaceOrder` is available only after `FF_ReviewOrder` has run, takes its inputs from agent variables set by that review and never from chat text, checks everything again, allows a quantity of 1 to 3, and takes no payment.
- Cards in the chat are built only from action results that the site has checked field by field and from the site's own catalog (names, prices and pictures by SKU), never from the model's words. Card buttons simply send a normal chat message.
- The orders route takes the customer id from the server's own shopper list, keyed by the demo persona, so the browser cannot ask for an arbitrary customer's orders, and it keeps only orders for products in the site's catalog.
- Salesforce credentials and the Gemini key exist only as Vercel environment variables on the server. Nothing secret is in the browser or in this repo.
- The three server routes are rate limited per IP. `/api/agent` and `/api/say` allow 12 requests a minute each and also have a daily cap across all visitors (`AGENT_DAILY_CAP` and `SPEECH_DAILY_CAP`, 400 each by default and 2,000 on the live site), and the daily budget is spent only right before the paid call. `/api/orders` allows 30 requests a minute and has no daily cap.
- The read-aloud route only speaks text that the chat route signed. Each reply carries a pass, an HMAC of the reply whose key is derived from `SF_CLIENT_SECRET`, so the route cannot be used to speak arbitrary text.

## Running it yourself

This is an outline rather than a one-command install, because part of the org setup was done by hand in Setup or through the Data 360 API and is not captured in the repo.

1. Generate the data. `node data/generate.mjs` writes `data/out/` (crm_contacts, web_orders, store_sales, returns, products and stores CSV files plus `manifest.json`), and also refreshes the demo shoppers in `web/lib/shoppers.generated.json`. Add `--as-of YYYY-MM-DD` for a fixed date; the same date always gives the same files.
2. Deploy the Salesforce project from `salesforce/` to an org with Agentforce and Data 360 available (a Developer Edition org was used), for example with `sf project deploy start --target-org <alias>`, then publish and activate the agent. `salesforce/README.md` has the details.
3. Load the data with `node scripts/load-crm.mjs [alias]` and `node scripts/load-history.mjs [alias]`. Both default to the alias `ff`.
4. Do the setup that is not in the repo:
   - accept the Agentforce terms in Setup (the agent setting cannot be deployed until then);
   - create the Data 360 data streams for contacts, web orders, store sales and returns, and an identity resolution ruleset that matches on email or normalized phone, then run it;
   - create the agent user, assign it the `FootwearForce_Agent_Access` permission set and the Data Cloud User permission set (without the latter, `FF_CustomerHistory` silently falls back to the Apex join). `FootwearForce_Agent_Access` must keep class access to `FF_Turn`, `FF_Orders` and `FF_Insights` as well as the action classes, because the storefront's REST calls run as this user;
   - create or adjust the External Client App with client credentials enabled and running as the agent user, since the metadata in the repo points at the original org's user;
   - optionally, turn on Agentforce observability as described under [Watching the agent in Salesforce](#watching-the-agent-in-salesforce).
5. Run the storefront from `web/`: `npm install`, then `npm run dev`. `npm run build` and `npm run lint` are also available, and `npm test` runs `node --test lib/*.test.ts` (the rate limit, follow-up suggestion and turn checks).
6. Set these environment variables (in Vercel for production, never committed):

| Variable | Needed for | Default |
| --- | --- | --- |
| `SF_INSTANCE_URL`, `SF_CLIENT_ID`, `SF_CLIENT_SECRET` | The chat, the account page's chat orders and the Insights page | none |
| `SF_AGENT_ID` | The chat | none |
| `GEMINI_API_KEY` | Gemini read-aloud, which also needs `SF_CLIENT_SECRET` to sign replies; without either the browser voice is used | none |
| `GEMINI_TTS_VOICE` | The Gemini voice | `Aoede` |
| `GEMINI_TTS_MODEL` | The Gemini text to speech model | `gemini-3.8-flash-lite-tts` |
| `AGENT_DAILY_CAP`, `SPEECH_DAILY_CAP` | Daily caps for `/api/agent` and `/api/say` (the live site sets both to 2,000) | `400` each |
| `SITE` | Only for `scripts/agent-evals.mjs`, the site to check | `https://footwearforce.space` |

Without the Salesforce variables the chat answers that it is not connected, the account page shows no chat orders, and the Insights page shows its saved copy.

## Known limits

- New CRM records reach Data 360 only after a data stream refresh and a matching run, and neither is scheduled in a Developer Edition org.
- Test chats create real exchange, case and order records in the org, which then show up on the Insights page and the account page. `node scripts/demo-reset.mjs` lists them and `node scripts/demo-reset.mjs --apply` deletes them.
- Orders placed in the chat are read straight from CRM by `FF_CustomerHistory` until Data 360 has matched them, and the action's data source line says so.
- The "How Puddles worked this out" view on the site shows which actions ran and what they returned, not the model's reasoning between them. Sessions & Intents in Salesforce shows more of the agent's choices.
- Salesforce lists Agentforce observability for Enterprise, Performance and Unlimited Editions. It works in this Developer Edition org, but the Analytics dashboards need Tableau Next. In a paid org, storing and querying the tracing data uses Data 360 credits.
- The rate limits and daily caps are kept in memory per server instance, so they reset when the instance restarts and each instance counts its own.
- A Developer Edition org has 5 MB of data storage, and the demo data already uses about 4 MB. Exchanges, cases and orders made in test chats add to it, so clear them now and then with `node scripts/demo-reset.mjs --apply`.

---

Salesforce, Agentforce and Data 360 are trademarks of Salesforce, Inc. This is an independent demo and is not affiliated with or endorsed by Salesforce.

Built by William Zhu.
