-- Tracelight schema — distributed trace store.
-- Apply with: node --env-file=.env.local scripts/migrate.mjs

-- One row per span. A trace is every span sharing a trace_id; the root
-- span is the one whose parent_span_id is null.
create table if not exists spans (
  span_id        text not null,
  trace_id       text not null,
  parent_span_id text,
  service_name   text not null,
  name           text not null,
  kind           text not null default 'internal',  -- internal|server|client|producer|consumer
  start_ms       double precision not null,         -- unix ms (fractional = sub-ms)
  end_ms         double precision not null,
  duration_ms    double precision not null,
  status         text not null default 'ok',        -- ok | error
  status_message text,
  attributes     jsonb not null default '{}',
  ingested_at    timestamptz not null default now(),
  primary key (trace_id, span_id)
);

create index if not exists spans_trace_idx   on spans (trace_id);
create index if not exists spans_service_idx on spans (service_name);
-- Root spans drive the trace list; index them by recency.
create index if not exists spans_root_idx on spans (start_ms desc)
  where parent_span_id is null;
