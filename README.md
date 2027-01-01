# Automation Atlas

Which task would you gladly hand off? Compare ten pairs in one of six groups, see your selections, and explore the evidence behind each idea.

[Browse the catalog](public/catalog.json) · [Suggest a task](https://github.com/Nafyou/automation-atlas/issues/new) · [Deploy a copy on Cloudflare](https://deploy.workers.cloudflare.com/?url=https://github.com/Nafyou/automation-atlas)

## What's in the data

The initial snapshot covers 77 tasks, including 21 in NYC development. Each has a proposed test and a constraint. 23 have a published price or usage allowance. Each price applies only to the linked tool or service. No row claims an experimentally established time saving. Blank costs are unknown. The seven activity benchmarks come from the US Bureau of Labor Statistics 2025 American Time Use Survey [participation](https://www.bls.gov/charts/american-time-use/activity-by-hldp.htm) and [time](https://www.bls.gov/charts/american-time-use/activity-by-hldh.htm) tables. The broader activity categories cannot establish demand for a particular task.

## Run locally

Use Node 24, npm and optionally Python 3.10 or newer.

```sh
npm install
npm test
npm run db
npm run dev
```

The optional database command builds atlas.sqlite from public/catalog.json with tasks, activities and metadata. Example query for the SQLite shell

```sql
SELECT field, COUNT(*) AS tasks, COUNT(price) AS priced FROM tasks GROUP BY field;
```

For a fresh Cloudflare account, sign in with Wrangler and run `npm run deploy`. In Workers Builds use the main branch, root directory, build command `npm test` and deploy command `npm run deploy`. This uses a Worker with static assets and a SQLite-backed Durable Object for poll storage. No AI key required. Local votes stay local.

## Run a paired field trial

A vote says someone wants help. A trial asks whether the proposed tool delivers it. Compare two methods on the same workload, time every retry and report **operator time and throughput separately**. Works offline with Node 24 alone, independent of the poll.

```sh
node trial/report.js trial/towels.json --html > report.html
node trial/report.js trial/towels.json > report.json
```

Open `report.html` locally. In the **synthetic** [towel example](trial/towels.json), assisted folding frees five operator minutes across 40 towels but slows the station from 180 to 144 accepted towels/hour. Double picks account for 130 of 180 recovery seconds. That's a reason to test a different pickup method, not to claim labor savings in the field.

[Field protocol and input reference](trial/README.md) · Use any stable catalog ID, including non-robotics tasks. Keep private logs and reports outside the repository.

## Reading the poll

Within each group a random sample of ten unordered pairs is drawn without replacement and sides are randomized. A task's share is its selections divided by recorded comparisons containing it. Keeping both tasks adds one exposure to each with no winner. Skipped pairs never reach the server. Counts under 30 are marked early as a display convention. Results depend on the opponents sampled. Volunteers can return, so comparisons cannot be interpreted as unique people, prevalence, willingness to pay or national rankings.

GET /catalog.json returns the versioned catalog. GET /api/results returns totals grouped by left ID, right ID and choice. POST /api/vote accepts a same-origin JSON object with a, b, choice and a random UUIDv4 receipt. Retries with the same receipt count once. Rate limiting uses the network address. The database retains receipts and task choices without account names or addresses. There is no identity verification or guarantee against organized voting. This single object is intended for a pilot.

## Contribute

Open an issue with a concrete task, who does it, current workaround, proposed test, remaining human work, and a link for any quoted price. Never submit personal records. For a contribution by pull request, add a new stable ID in public/catalog.json and use an existing ballot and icon. Keep old IDs unchanged. Use null for unknown prices. Provide a dated link, region, unit and scope. Run the tests and SQLite export. For actual experiments report the baseline, attempts, failures, human correction time and all costs. Separate vendor claims from independent trials.

Code is MIT licensed. Original catalog text is [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Attribute Automation Atlas and identify changes. Linked material remains with its respective owners. [Lucide icon notices](public/ICONS.txt).
