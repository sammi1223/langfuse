# Langfuse · Release comparison

Compare p95 latency and average cost per trace by name. A rise above 10% flags a metric for investigation.

This offline companion was added to the [sammi1223 fork](https://github.com/sammi1223/langfuse) on 2026-12-25 with AI assistance. [Upstream Langfuse](https://github.com/langfuse/langfuse) retains its original attribution and licensing. This addition runs independently of the server and does not change application routes.

## Try it locally

1. Download [index.html](index.html) with the GitHub **Download raw file** button and open it in a browser. The page starts with synthetic examples.
2. Choose **Open JSON file** to read an authorized local export. Supply an array or an object containing a `data` array. Use a single snapshot up to 10 MiB. Combine pages without repeating IDs.
3. Filter the table and export matching rows as JSON. Summary cards reflect the full selection before text search. Data stays in memory. Treat the results as sensitive if the input is private.

Use saved GET /api/public/traces data with id, name, release, latency (seconds) and totalCost. Include two releases or more. P95 uses nearest rank. Missing metrics are excluded independently and marked partial. A positive change from zero triggers a check. Small samples and changes in traffic mix can skew results.

[Upstream API source](../web/src/features/public-api/types/traces.ts) · [DOM tests](report.test.cjs)

## Run the tests

Copy `index.html` and `report.test.cjs` to an empty directory outside the monorepo. With Node.js 24+ installed, run the following there.

```sh
npm install --no-save jsdom@31.0.1
node --test report.test.cjs
```

The tests use isolated jsdom documents and synthetic fixtures. They need no application backend or credentials.
