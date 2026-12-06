# FootwearForce: Salesforce project

This folder is the Salesforce DX project behind the FootwearForce demo: the Agentforce agent, the Apex it acts through, the custom objects that hold the fictional purchase history, the permission sets, the External Client App the storefront signs in with, and the settings that turn on Agentforce and Data 360. The root `README.md` explains how it fits together with the storefront; this page covers what is here and how to work with it.

The demo org is a Developer Edition org with the CLI alias `ff`, and the commands below use that alias. Run them from this `salesforce/` folder.

## What is in `force-app/main/default`

### The agent

| Path | Contents |
| --- | --- |
| `aiAuthoringBundles/FootwearForce_Assistant/` | The agent's source in Agent Script (`FootwearForce_Assistant.agent`). This is the file to edit. |
| `aiAgentDefinitionVersions/FootwearForce_Assistant#1` to `#11` | The published versions, written back by publishing. Version 11 is the newest and the active one. |
| `aiAgents/FootwearForce_Assistant.aiAgentDefinition-meta.xml` | The agent definition. |

Version 11 has a router, four subagents (`fit_and_exchanges`, `order_status`, `loyalty`, `shopping`) plus `off_topic`, eight Apex actions, and three External variables that only the storefront sets through the Agent API: `customer_id` (the signed-in shopper), `turn_key` (a one-time key per message) and `profile_mode` (`unified` or `web_only`). The agent runs as the agent user named in `default_agent_user`.

### Apex classes

| Role | Class | Purpose |
| --- | --- | --- |
| Agent actions | `FF_GetOrderStatus` | Finds one of the shopper's website orders and says whether it is inside their return window. |
| | `FF_GetFitRecommendation` | Recommends a size in a product from the sizes the shopper kept and returned on the web and in stores. |
| | `FF_CreateExchange` | Creates a size exchange and a case, and enforces the return policy for the shopper's tier. |
| | `FF_OpenSupportCase` | Opens a case for a request the assistant cannot approve, such as an exchange outside the window. |
| | `FF_GetCustomerSnapshot` | Returns the shopper's loyalty tier, return window and purchase history across web and stores. |
| | `FF_BrowseProducts` | Lists the catalog with prices. Writes nothing. |
| | `FF_ReviewOrder` | Checks an order and its total before it is placed, and proposes a size from history. Writes nothing. |
| | `FF_PlaceOrder` | Places a reviewed order as a `Web_Order__c` record after the shopper confirms, checking everything again. No payment. |
| Shared logic | `FF_CustomerHistory` | The only class that reads a shopper's history. By default it asks Data 360 which records are linked to the shopper and falls back to an Apex join on email and phone; in `web_only` mode it reads the contact's website orders only. |
| | `FF_FitAdvisor` | The size rules, using what the shopper kept in other waterproof and regular shoes. |
| | `FF_Shop` | The ordering rules shared by review and place: products, sizes, quantities 1 to 3 and prices. |
| REST endpoints for the storefront | `FF_Turn` | `POST /services/apexrest/ff/turn`: returns, and deletes, what the actions recorded for one message. Actions also call it to record their results. |
| | `FF_Orders` | `POST /services/apexrest/ff/orders`: the orders one shopper placed in the demo, with the assistant or on a product page, for the account page. Read only. |
| | `FF_Checkout` | `POST /services/apexrest/ff/checkout`: places an order from a product page with the shopper's chosen size and quantity, checked by `FF_Shop` and created by `FF_PlaceOrder.place`, so chat and website orders share one run of `WEB-9xxxx` numbers. No payment. |
| | `FF_Insights` | `GET /services/apexrest/ff/insights`: the figures for the Insights page. Read only. |
| Tests | `FF_AgentActionsTest` | The fit, order status, exchange, support case and snapshot actions, including the `web_only` mode. |
| | `FF_ShoppingTest` | Browsing, reviewing and placing orders in chat and on the website, `FF_Turn`, `FF_Orders` and `FF_Checkout`. |
| | `FF_InsightsTest` | `FF_Insights`. |

### Custom objects and fields

| Object | What it holds | Fields |
| --- | --- | --- |
| `Contact` (standard, extra fields) | Loyalty members | `Customer_Id__c`, `Loyalty_Tier__c`, `Loyalty_Points__c`, `Member_Since__c`, and the formula `Phone_E164__c` used for matching |
| `Web_Order__c` | Website orders; stands in for the e-commerce system | Order id, dates, product, size, price, quantity, status, `Created_By_Agent__c` for orders placed in chat, `Placed_On_Website__c` for orders placed on a product page, and the formula `Party_Id__c` |
| `Store_Sale__c` | Store purchases; stands in for the point-of-sale system, which knows shoppers only by initial, surname and phone | Transaction id, store, product, size, price, quantity, and the formulas `Phone_E164__c` and `Party_Id__c` |
| `Return__c` | Returns from the website and the stores | Return id, original purchase, channel, product, size, reason, refund, contact details |
| `Exchange_Request__c` | Exchanges created by the agent or a service rep, with a tab | Contact, case, order, product, from and to size, fee, shipping, status, `Created_By_Agent__c` |
| `Agent_Turn__c` | A short-lived note of what the actions did for one message, deleted when the storefront reads it | `Key__c`, `Steps__c` |

The formula fields give Data 360 its matching keys.

### Access, sign-in and settings

| Path | Contents |
| --- | --- |
| `permissionsets/FootwearForce_Agent_Access` | For the agent user: object and field read access (needed even though the Apex runs without sharing) and class access to every action class, `FF_CustomerHistory`, `FF_FitAdvisor`, `FF_Shop`, `FF_Turn`, `FF_Orders`, `FF_Checkout` and `FF_Insights`. The storefront's REST calls run as this user, so all four endpoint classes must stay in it. |
| `permissionsets/FootwearForce_Demo` | For people working in the org: access to the demo fields, purchase history and exchange requests. |
| `externalClientApps/FootwearForce_Storefront` and `extlClntAppOauthPolicies/FootwearForce_Storefront_oauthPlcy` | The External Client App the storefront signs in with, using the client credentials flow and running as the agent user. |
| `settings/CustomerDataPlatform`, `settings/EinsteinCopilot` | Turn on Data 360 and Agentforce. |
| `settings/Bot` | The agents setting. It cannot be deployed until the Agentforce terms are accepted in Setup. |
| `tabs/Exchange_Request__c` | The Exchange Requests tab. |

The other folders under `force-app/main/default` are empty.

## Deploy to an org

```sh
sf project deploy start --target-org ff
```

Things to know before deploying to a new org:

- Accept the Agentforce terms in Setup first; the agents setting fails to deploy until then.
- The agent user (`default_agent_user` in the `.agent` file) and the External Client App's `clientCredentialsFlowUser` name the original org's agent user. Create an agent user in your org and change both, or adjust the External Client App in Setup afterwards.
- Assign the agent user `FootwearForce_Agent_Access` and, by hand, the Data Cloud User permission set (`GenieUserEnhancedSecurity`). The second is not in the repo. Without it the Data 360 query fails with "This feature is not currently enabled for this user" and `FF_CustomerHistory` silently falls back to the Apex join, which its `source` line then reports.
- The Data 360 data streams and the identity resolution ruleset were created in Setup and through the Data 360 API, not from this project. The root `README.md` lists that setup.

## Publish and activate the agent

After changing `FootwearForce_Assistant.agent`, publish it as a new version and then activate that version. The next version would be 12, so for example:

```sh
sf agent publish authoring-bundle --api-name FootwearForce_Assistant --target-org ff
sf agent activate --api-name FootwearForce_Assistant --version 12 --target-org ff
```

Always pass `--version N` to `sf agent activate`. Without it the command hangs with no output when more than one inactive version exists. Agent variable descriptions are limited to 255 characters; longer ones fail at publish.

## Run the Apex tests

```sh
sf apex run test --class-names FF_AgentActionsTest --class-names FF_ShoppingTest --class-names FF_InsightsTest --code-coverage --result-format human --wait 10 --target-org ff
```

## Preview the agent

Preview the active agent with its real Apex actions, signed in as Maya (`C-10001`) or Jordan (`C-10002`):

```sh
sf agent preview --api-name FootwearForce_Assistant --use-live-actions --context-variables customer_id=C-10001 --target-org ff
```

Without `--use-live-actions` the preview simulates the actions instead of running them. With live actions, confirming an exchange or an order creates real records, so clean up afterwards with the reset script below.

## Watch the agent's conversations

Agentforce observability is on in the demo org: Audit and Feedback, Agentforce Session Tracing (with Observability Intent Clustering) and Agent Platform Tracing, all under Setup → Einstein Audit, Analytics, and Monitoring Setup. Conversations then appear in Agentforce Studio under Sessions & Intents, for users with the Access Agentforce Optimization and Data Cloud User permission sets:

```sh
sf org assign permset --name AgentforceInteractionExplorer --name GenieUserEnhancedSecurity --target-org ff
```

The tracing data lives in Data 360, so it can also be queried; for example, `SELECT COUNT() FROM ssot__AiAgentSession__dlm` counts the recorded sessions. Only conversations after tracing was turned on are recorded.

## Scripts in the repo root

| Script | What it does |
| --- | --- |
| `node scripts/load-crm.mjs [alias]` | Loads the generated loyalty members into `Contact`. Default alias `ff`. |
| `node scripts/load-history.mjs [alias]` | Loads the generated web orders, store sales and returns into the custom objects. Default alias `ff`. |
| `node scripts/demo-reset.mjs [--apply] [--org <alias>]` | Lists the exchanges, cases, chat orders and leftover `Agent_Turn__c` records the assistant created, and deletes them with `--apply`. Default org `ff`. |
| `node scripts/agent-evals.mjs [--save]` | Sends ten set questions through the live storefront and checks the actions, cards and replies. `--save` writes `web/lib/evals.snapshot.json`, which the Insights page shows. Set `SITE` to check another deployment. |

Salesforce's own runner, `sf agent test run-eval`, works in this org but could not set the custom `customer_id` variable, so every case answered "please sign in". That is why the checks go through the storefront.
