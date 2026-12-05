# FootwearForce storefront

This is the storefront for the FootwearForce demo, live at https://footwearforce.space. It is a Next.js 16 app with React 19 and Tailwind 4, deployed on Vercel. It shows the fictional shoe catalog, the account and Insights pages, and Puddles, the chat assistant, whose answers come from an Agentforce agent in Salesforce through server routes under `app/api/`. The browser never holds a Salesforce or Gemini key.

For the architecture, the Salesforce side and the full setup, read the [root README](../README.md).

## Commands

The project uses npm (there is a `package-lock.json`). Run these from this `web/` folder:

| Command | What it does |
| --- | --- |
| `npm install` | Installs the dependencies. |
| `npm run dev` | Starts the development server on http://localhost:3000. |
| `npm run build` | Builds for production. |
| `npm run lint` | Runs ESLint. |
| `npm test` | Runs `node --test lib/*.test.ts`: the tests for the rate limit, the follow-up suggestions and the checks on action results. |

## Environment variables

None are needed to browse the store. Without the Salesforce variables the chat answers that it is not connected, the account page shows no orders placed in chat, and the Insights page shows its saved copy. In production they are set in Vercel and never committed.

| Variable | Read by | Default |
| --- | --- | --- |
| `SF_INSTANCE_URL`, `SF_CLIENT_ID`, `SF_CLIENT_SECRET` | `app/api/agent`, `app/api/orders`, `lib/insights.ts`; `SF_CLIENT_SECRET` also keys the read-aloud pass in `lib/speech.ts` | none |
| `SF_AGENT_ID` | `app/api/agent` | none |
| `GEMINI_API_KEY` | `lib/speech.ts`, for Gemini read-aloud; without it the browser's own voice is used | none |
| `GEMINI_TTS_VOICE` | `lib/speech.ts` | `Aoede` |
| `GEMINI_TTS_MODEL` | `lib/speech.ts` | `gemini-3.8-flash-lite-tts` |
| `AGENT_DAILY_CAP` | `app/api/agent` | `400` |
| `SPEECH_DAILY_CAP` | `app/api/say` | `400` |

## Before changing code

This Next.js version has breaking changes, so its APIs, conventions and file structure may differ from what you know. As `AGENTS.md` says, read the relevant guide in `node_modules/next/dist/docs/` before writing code, and heed deprecation notices.

All of the site's wording lives in `content/copy.json`.
