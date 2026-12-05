# FootwearForce

A retail demo of Salesforce Data 360 and Agentforce, built around a fictional brand.

FootwearForce sells waterproof running and outdoor shoes on its website and in 40 stores. Each system knows a different piece of the customer. This demo joins those pieces into one profile in Data 360, then puts an Agentforce agent on the storefront that answers each shopper using their full history.

The signature moment: two customers send the same message, "my Trail Runners are too tight", and get two different, correct answers.

- **Maya Chen** is a Gold member. Her store history shows she swapped a waterproof boot from a 9 to a 9.5, so the agent suggests a 9.5 and creates a free exchange.
- **Jordan Reyes** is a new customer whose order is past the 30-day return window, so the agent explains the policy and offers the options that apply.

Everything here is fictional: the brand, the customers and the data.

## What's in the repo

| Folder | Contents |
| --- | --- |
| `salesforce/` | Salesforce project: objects, Apex agent actions, the agent, tests |
| `data/` | Seeded data generator and the CSV files it produces |
| `web/` | The storefront (Next.js, deployed to Vercel at footwearforce.space) |
| `scripts/` | Setup, data load, demo check, demo reset, recording |
| `docs/` | Demo script, architecture, setup guide |

## Status

In progress. The data generator is done. The Salesforce org, agent and storefront are being built.

## Generate the data

```
node data/generate.mjs
```

The output goes to `data/out/`. The same `--as-of` date always produces the same files.

Built by William Zhu.
