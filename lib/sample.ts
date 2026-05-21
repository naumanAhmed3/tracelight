import { randomBytes } from 'node:crypto';
import type { SpanInput, SpanKind } from './types';

// ─────────────────────────────────────────────────────────────
// Generates realistic microservice traces so the viewer has
// something to show. Each template is a span tree; children are
// laid out inside the parent's window with jittered timings, and
// a leaf occasionally errors and propagates up.
// ─────────────────────────────────────────────────────────────

interface Node {
  service: string;
  name: string;
  kind: SpanKind;
  ms: number; // nominal self+children duration
  children?: Node[];
}

const TEMPLATES: Node[] = [
  {
    service: 'api-gateway',
    name: 'GET /checkout',
    kind: 'server',
    ms: 420,
    children: [
      {
        service: 'auth-service',
        name: 'authorize',
        kind: 'server',
        ms: 55,
        children: [{ service: 'auth-service', name: 'verify-jwt', kind: 'internal', ms: 12 }],
      },
      {
        service: 'cart-service',
        name: 'load-cart',
        kind: 'server',
        ms: 90,
        children: [{ service: 'postgres', name: 'SELECT carts', kind: 'client', ms: 60 }],
      },
      {
        service: 'inventory-service',
        name: 'check-stock',
        kind: 'server',
        ms: 70,
        children: [{ service: 'redis', name: 'GET stock:*', kind: 'client', ms: 8 }],
      },
      {
        service: 'payment-service',
        name: 'charge-card',
        kind: 'server',
        ms: 180,
        children: [{ service: 'stripe-api', name: 'POST /v1/charges', kind: 'client', ms: 150 }],
      },
    ],
  },
  {
    service: 'api-gateway',
    name: 'GET /search',
    kind: 'server',
    ms: 260,
    children: [
      {
        service: 'search-service',
        name: 'query',
        kind: 'server',
        ms: 160,
        children: [{ service: 'elasticsearch', name: 'POST /_search', kind: 'client', ms: 130 }],
      },
      {
        service: 'catalog-service',
        name: 'enrich-results',
        kind: 'server',
        ms: 80,
        children: [{ service: 'postgres', name: 'SELECT products', kind: 'client', ms: 55 }],
      },
    ],
  },
  {
    service: 'api-gateway',
    name: 'POST /signup',
    kind: 'server',
    ms: 340,
    children: [
      {
        service: 'auth-service',
        name: 'create-user',
        kind: 'server',
        ms: 110,
        children: [{ service: 'postgres', name: 'INSERT users', kind: 'client', ms: 70 }],
      },
      {
        service: 'email-service',
        name: 'send-welcome',
        kind: 'server',
        ms: 140,
        children: [{ service: 'sendgrid-api', name: 'POST /mail/send', kind: 'client', ms: 120 }],
      },
      { service: 'analytics-service', name: 'track-signup', kind: 'producer', ms: 25 },
    ],
  },
];

const hexId = (bytes: number) => randomBytes(bytes).toString('hex');
const jitter = (base: number) => base * (0.7 + Math.random() * 0.6);

interface BuildCtx {
  traceId: string;
  spans: SpanInput[];
  faulty: boolean; // this trace is destined to contain an error
}

function materialize(
  node: Node,
  ctx: BuildCtx,
  parentId: string | null,
  startMs: number,
): { span: SpanInput; failed: boolean } {
  const spanId = hexId(8);
  const totalMs = jitter(node.ms);
  const children = node.children ?? [];

  // Lay children out sequentially inside a centred window of the parent.
  const pad = totalMs * 0.08;
  let cursor = startMs + pad;
  let childFailed = false;
  for (const child of children) {
    const res = materialize(child, ctx, spanId, cursor);
    cursor = res.span.end_ms + jitter(4);
    childFailed = childFailed || res.failed;
  }

  // A leaf in a faulty trace has a chance to be the failure point.
  const isLeaf = children.length === 0;
  const selfError = ctx.faulty && isLeaf && Math.random() < 0.5;
  const failed = childFailed || selfError;

  const endMs = Math.max(startMs + totalMs, cursor + pad);
  const span: SpanInput = {
    span_id: spanId,
    trace_id: ctx.traceId,
    parent_span_id: parentId,
    service_name: node.service,
    name: node.name,
    kind: node.kind,
    start_ms: startMs,
    end_ms: endMs,
    duration_ms: endMs - startMs,
    status: failed ? 'error' : 'ok',
    status_message: selfError ? 'upstream dependency returned 5xx' : null,
    attributes: {
      'span.kind': node.kind,
      ...(node.kind === 'client' && node.service.endsWith('-api')
        ? { 'http.method': node.name.split(' ')[0], 'peer.service': node.service }
        : {}),
    },
  };
  ctx.spans.push(span);
  return { span, failed };
}

/** Build `count` traces spread over the last ~30 minutes. */
export function buildSampleTraces(count = 24): SpanInput[] {
  const all: SpanInput[] = [];
  const now = Date.now();
  for (let i = 0; i < count; i++) {
    const template = TEMPLATES[Math.floor(Math.random() * TEMPLATES.length)];
    const startMs = now - Math.random() * 30 * 60_000;
    const ctx: BuildCtx = {
      traceId: hexId(16),
      spans: [],
      faulty: Math.random() < 0.18, // ~1 in 6 traces has an error
    };
    materialize(template, ctx, null, startMs);
    all.push(...ctx.spans);
  }
  return all;
}
