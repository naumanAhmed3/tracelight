import type { SpanInput, SpanKind } from './types';

// ─────────────────────────────────────────────────────────────
// Parses OTLP/HTTP JSON (the OpenTelemetry wire format) into flat
// span rows. The OTLP shape is deeply nested —
//   resourceSpans[] → scopeSpans[] → spans[]
// — and the service name lives on the resource, so flattening it
// is the first real job of any trace backend.
// ─────────────────────────────────────────────────────────────

interface OtlpAttr {
  key: string;
  value?: Record<string, unknown>;
}

const KIND_MAP: Record<number, SpanKind> = {
  0: 'internal',
  1: 'internal',
  2: 'server',
  3: 'client',
  4: 'producer',
  5: 'consumer',
};

/** Unwrap an OTLP AnyValue into a plain JS value. */
function attrValue(v: Record<string, unknown> | undefined): unknown {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('boolValue' in v) return v.boolValue;
  if ('intValue' in v) return Number(v.intValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('arrayValue' in v) {
    const arr = (v.arrayValue as { values?: Record<string, unknown>[] })?.values ?? [];
    return arr.map(attrValue);
  }
  return null;
}

function flattenAttrs(attrs: OtlpAttr[] | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const a of attrs ?? []) {
    if (a?.key) out[a.key] = attrValue(a.value);
  }
  return out;
}

/** Parse an OTLP/HTTP JSON payload into span rows. Throws on bad input. */
export function parseOtlp(payload: unknown): SpanInput[] {
  const root = payload as { resourceSpans?: unknown[] };
  if (!root || !Array.isArray(root.resourceSpans)) {
    throw new Error('Payload is not OTLP/HTTP JSON (missing resourceSpans)');
  }

  const spans: SpanInput[] = [];

  for (const rs of root.resourceSpans as Record<string, unknown>[]) {
    const resourceAttrs = flattenAttrs(
      (rs.resource as { attributes?: OtlpAttr[] })?.attributes,
    );
    const serviceName =
      (resourceAttrs['service.name'] as string) || 'unknown-service';

    const scopeSpans = (rs.scopeSpans ?? rs.instrumentationLibrarySpans ?? []) as Record<
      string,
      unknown
    >[];

    for (const ss of scopeSpans) {
      for (const s of (ss.spans ?? []) as Record<string, unknown>[]) {
        const startNs = Number(s.startTimeUnixNano ?? 0);
        const endNs = Number(s.endTimeUnixNano ?? 0);
        const startMs = startNs / 1e6;
        const endMs = endNs / 1e6;
        const statusCode = (s.status as { code?: number })?.code ?? 0;

        spans.push({
          span_id: String(s.spanId ?? ''),
          trace_id: String(s.traceId ?? ''),
          parent_span_id: s.parentSpanId ? String(s.parentSpanId) : null,
          service_name: serviceName,
          name: String(s.name ?? 'unnamed'),
          kind: KIND_MAP[Number(s.kind ?? 0)] ?? 'internal',
          start_ms: startMs,
          end_ms: endMs,
          duration_ms: Math.max(0, endMs - startMs),
          status: statusCode === 2 ? 'error' : 'ok',
          status_message:
            ((s.status as { message?: string })?.message as string) || null,
          attributes: flattenAttrs(s.attributes as OtlpAttr[]),
        });
      }
    }
  }

  return spans.filter((s) => s.span_id && s.trace_id);
}
