import { db } from './db';
import type {
  ServiceStat,
  Span,
  SpanInput,
  TraceStats,
  TraceSummary,
} from './types';

// ─────────────────────────────────────────────────────────────
// Span store + trace/service rollups.
// ─────────────────────────────────────────────────────────────

/** Bulk-insert spans, ignoring duplicates (same trace_id + span_id). */
export async function insertSpans(spans: SpanInput[]): Promise<number> {
  if (spans.length === 0) return 0;
  const sql = db();
  await sql.begin(async (tx) => {
    for (const s of spans) {
      await tx`
        insert into spans (
          span_id, trace_id, parent_span_id, service_name, name, kind,
          start_ms, end_ms, duration_ms, status, status_message, attributes
        ) values (
          ${s.span_id}, ${s.trace_id}, ${s.parent_span_id}, ${s.service_name},
          ${s.name}, ${s.kind}, ${s.start_ms}, ${s.end_ms}, ${s.duration_ms},
          ${s.status}, ${s.status_message}, ${tx.json(s.attributes as never)}
        )
        on conflict (trace_id, span_id) do nothing`;
    }
  });
  return spans.length;
}

/** Recent traces, summarised one row per trace (keyed on the root span). */
export async function listTraces(limit = 80): Promise<TraceSummary[]> {
  return db()<TraceSummary[]>`
    select
      r.trace_id,
      r.service_name as root_service,
      r.name         as root_name,
      r.start_ms,
      r.duration_ms,
      agg.span_count,
      agg.service_count,
      agg.error_count
    from spans r
    join (
      select trace_id,
             count(*)::int                                  as span_count,
             count(distinct service_name)::int              as service_count,
             count(*) filter (where status = 'error')::int  as error_count
      from spans
      group by trace_id
    ) agg on agg.trace_id = r.trace_id
    where r.parent_span_id is null
    order by r.start_ms desc
    limit ${limit}`;
}

/** Every span in a trace, ordered for a waterfall layout. */
export async function getTraceSpans(traceId: string): Promise<Span[]> {
  return db()<Span[]>`
    select * from spans where trace_id = ${traceId} order by start_ms asc`;
}

/** Headline stats across all stored traces. */
export async function getStats(): Promise<TraceStats> {
  const sql = db();
  const [[counts], [pct]] = await Promise.all([
    sql<{ traces: number; spans: number; services: number; error_rate: number }[]>`
      select
        count(*) filter (where parent_span_id is null)::int as traces,
        count(*)::int                                       as spans,
        count(distinct service_name)::int                   as services,
        coalesce(
          count(*) filter (where status = 'error')::float
            / nullif(count(*), 0), 0)                       as error_rate
      from spans`,
    sql<{ p50: number; p95: number; p99: number }[]>`
      select
        coalesce(percentile_cont(0.5)  within group (order by duration_ms), 0) as p50,
        coalesce(percentile_cont(0.95) within group (order by duration_ms), 0) as p95,
        coalesce(percentile_cont(0.99) within group (order by duration_ms), 0) as p99
      from spans where parent_span_id is null`,
  ]);
  return {
    traces: counts.traces,
    spans: counts.spans,
    services: counts.services,
    errorRate: counts.error_rate,
    p50: pct.p50,
    p95: pct.p95,
    p99: pct.p99,
  };
}

/** Per-service latency + error rollup. */
export async function getServiceStats(): Promise<ServiceStat[]> {
  const rows = await db()<
    Omit<ServiceStat, 'errorRate'>[] & { span_count: number; error_count: number }[]
  >`
    select
      service_name,
      count(*)::int                                  as span_count,
      count(*) filter (where status = 'error')::int  as error_count,
      coalesce(percentile_cont(0.5)  within group (order by duration_ms), 0) as p50,
      coalesce(percentile_cont(0.95) within group (order by duration_ms), 0) as p95,
      coalesce(percentile_cont(0.99) within group (order by duration_ms), 0) as p99
    from spans
    group by service_name
    order by span_count desc`;
  return rows.map((r) => ({
    ...r,
    errorRate: r.span_count === 0 ? 0 : r.error_count / r.span_count,
  }));
}

export async function clearAll(): Promise<void> {
  await db()`truncate table spans`;
}
