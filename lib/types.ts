export type SpanKind = 'internal' | 'server' | 'client' | 'producer' | 'consumer';
export type SpanStatus = 'ok' | 'error';

export interface Span {
  span_id: string;
  trace_id: string;
  parent_span_id: string | null;
  service_name: string;
  name: string;
  kind: SpanKind;
  start_ms: number;
  end_ms: number;
  duration_ms: number;
  status: SpanStatus;
  status_message: string | null;
  attributes: Record<string, unknown>;
  ingested_at: string;
}

/** A span input row, pre-persistence. */
export type SpanInput = Omit<Span, 'ingested_at'>;

/** A trace summary row for the trace list. */
export interface TraceSummary {
  trace_id: string;
  root_service: string;
  root_name: string;
  start_ms: number;
  duration_ms: number;
  span_count: number;
  service_count: number;
  error_count: number;
}

/** Aggregate stats across recent traces. */
export interface TraceStats {
  traces: number;
  spans: number;
  services: number;
  errorRate: number;
  p50: number;
  p95: number;
  p99: number;
}

/** Per-service rollup for the service view. */
export interface ServiceStat {
  service_name: string;
  span_count: number;
  error_count: number;
  errorRate: number;
  p50: number;
  p95: number;
  p99: number;
}
