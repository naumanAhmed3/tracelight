# Tracelight — Distributed Trace Viewer

Ingest **OpenTelemetry** spans and explore them as **waterfall traces**,
with a per-service latency rollup and p50/p95/p99 percentiles. A small,
readable Jaeger/Honeycomb-style trace backend.

**[▶ Live demo](https://tracelight-rosy.vercel.app)** · **[Repo](https://github.com/naumanAhmed3/tracelight)**

---

## Why this exists

A single request in a microservice system touches a dozen services. When
it's slow or fails, a flat log tells you nothing — you need the **trace**:
the tree of spans, who called whom, where the milliseconds went. Building
a trace viewer means handling the real OpenTelemetry wire format,
reconstructing a span tree from flat rows, laying it out on a timeline,
and computing latency percentiles. That's what Tracelight does.

## What it does

| Capability | How |
|---|---|
| **OTLP ingestion** | `POST /v1/traces` accepts standard OpenTelemetry OTLP/HTTP JSON — point an OTel SDK or Collector straight at it |
| **Span-tree reconstruction** | Flat span rows are rebuilt into a parent→child tree and flattened depth-first for the waterfall |
| **Waterfall view** | Every span placed on a shared timeline — offset by start time, sized by duration, coloured per service, indented by depth |
| **Latency percentiles** | `percentile_cont` in Postgres for true p50/p95/p99 — overall and per service |
| **Service rollup** | Span volume, error rate and latency distribution for each service |

## Architecture

```
 OTel SDK / Collector ─▶ POST /v1/traces ─▶ parseOtlp() ─▶ spans table
                                                              │
                          ┌───────────────────────────────────┤
                          ▼                  ▼                 ▼
                   trace list +        waterfall view     service rollup
                   percentiles      (tree → timeline)    (per-service p95)
```

OTLP is deeply nested — `resourceSpans[] → scopeSpans[] → spans[]`, with
the service name living on the *resource* and attributes encoded as
typed `AnyValue` unions. `lib/otlp.ts` flattens all of that into plain
span rows.

A **trace** is simply every span sharing a `trace_id`; the **root** is
the span whose `parent_span_id` is null. The waterfall rebuilds the tree
from those flat rows, orders it depth-first, and positions each span on a
timeline normalised to `[traceStart, traceEnd]`.

## Tech

- **TypeScript**, **Next.js 16** (App Router) — server-rendered
- **Postgres** via `postgres.js` — `percentile_cont` for real percentiles
- **Tailwind CSS v4**
- **Vercel**

## Send traces

```http
POST /v1/traces        OTLP/HTTP JSON  →  202 { accepted }
POST /api/seed         generate sample microservice traces
```

Any OpenTelemetry SDK works — set the OTLP HTTP exporter endpoint to
`https://tracelight-rosy.vercel.app/v1/traces`. The dashboard's
"Load sample traces" button generates realistic checkout / search /
signup traces (with occasional injected errors) so there's something to
explore immediately.

## Run it

```bash
pnpm install
echo 'DATABASE_URL=postgres://…' > .env.local
node --env-file=.env.local scripts/migrate.mjs
pnpm dev
```

## Project layout

```
app/
  v1/traces        OTLP ingestion endpoint
  api/seed         sample-trace generator
  page.tsx         trace list + percentile stats
  traces/[id]/     the waterfall view
  services/        per-service latency rollup
lib/
  otlp.ts          OTLP/HTTP JSON parser
  repo.ts          span store + trace/service rollups (percentile_cont)
  sample.ts        realistic microservice trace generator
  schema.sql       the spans table
```
