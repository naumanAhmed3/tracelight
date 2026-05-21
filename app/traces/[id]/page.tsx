import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTraceSpans } from '@/lib/repo';
import type { Span } from '@/lib/types';
import { fmtMs, serviceColor } from '@/lib/format';
import { Nav } from '../../nav';

export const dynamic = 'force-dynamic';

interface Row {
  span: Span;
  depth: number;
}

/** Flatten the span set into a depth-first ordered list (parent → children). */
function flatten(spans: Span[]): Row[] {
  const ids = new Set(spans.map((s) => s.span_id));
  const byParent = new Map<string | null, Span[]>();
  for (const s of spans) {
    const key = s.parent_span_id && ids.has(s.parent_span_id) ? s.parent_span_id : null;
    (byParent.get(key) ?? byParent.set(key, []).get(key)!).push(s);
  }
  for (const arr of byParent.values()) arr.sort((a, b) => a.start_ms - b.start_ms);
  const rows: Row[] = [];
  const walk = (key: string | null, depth: number) => {
    for (const s of byParent.get(key) ?? []) {
      rows.push({ span: s, depth });
      walk(s.span_id, depth + 1);
    }
  };
  walk(null, 0);
  return rows;
}

export default async function TracePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const spans = await getTraceSpans(id).catch(() => []);
  if (spans.length === 0) notFound();

  const rows = flatten(spans);
  const traceStart = Math.min(...spans.map((s) => s.start_ms));
  const traceEnd = Math.max(...spans.map((s) => s.end_ms));
  const traceDur = Math.max(1, traceEnd - traceStart);
  const services = [...new Set(spans.map((s) => s.service_name))];
  const errors = spans.filter((s) => s.status === 'error').length;
  const root = rows[0]?.span;
  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="min-h-screen">
      <Nav active="traces" />
      <main className="max-w-6xl mx-auto px-6 py-6">
        <Link href="/" className="text-sm text-neutral-500 hover:text-neutral-300">
          ← All traces
        </Link>

        {/* Header */}
        <div className="mt-3 mb-5">
          <div className="flex items-center gap-2.5">
            <span
              className="w-2.5 h-2.5 rounded-full"
              style={{ background: serviceColor(root?.service_name ?? '') }}
            />
            <h1 className="font-mono text-sm">{root?.name}</h1>
            <span className="text-neutral-600 text-xs">· {root?.service_name}</span>
          </div>
          <div className="flex gap-4 mt-2 text-xs text-neutral-500">
            <span>
              Duration <span className="font-mono text-neutral-300">{fmtMs(traceDur)}</span>
            </span>
            <span>
              Spans <span className="font-mono text-neutral-300">{spans.length}</span>
            </span>
            <span>
              Services <span className="font-mono text-neutral-300">{services.length}</span>
            </span>
            {errors > 0 && <span className="text-rose-300">{errors} error span(s)</span>}
            <span className="font-mono text-neutral-600">trace {id.slice(0, 16)}…</span>
          </div>
        </div>

        {/* Waterfall */}
        <div className="bg-surface rounded-xl ring-1 ring-edge overflow-hidden tl-fade">
          {/* Time axis */}
          <div className="flex border-b border-edge-soft text-[10px] font-mono text-neutral-600">
            <div className="w-[38%] px-4 py-1.5 shrink-0">span</div>
            <div className="flex-1 relative py-1.5">
              {ticks.map((t) => (
                <span
                  key={t}
                  className="absolute -translate-x-1/2"
                  style={{ left: `${t * 100}%` }}
                >
                  {fmtMs(traceDur * t)}
                </span>
              ))}
            </div>
          </div>

          {/* Rows */}
          {rows.map(({ span, depth }) => {
            const leftPct = ((span.start_ms - traceStart) / traceDur) * 100;
            const widthPct = Math.max((span.duration_ms / traceDur) * 100, 0.5);
            const color = span.status === 'error' ? '#fb7185' : serviceColor(span.service_name);
            return (
              <details key={span.span_id} className="group border-b border-edge-soft last:border-0">
                <summary className="flex items-center hover:bg-surface-2 transition-colors">
                  {/* Label */}
                  <div
                    className="w-[38%] shrink-0 px-4 py-2 flex items-center gap-2 min-w-0"
                    style={{ paddingLeft: `${16 + depth * 16}px` }}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ background: color }}
                    />
                    <span className="text-[13px] font-mono truncate">{span.name}</span>
                    <span className="text-[10px] text-neutral-600 truncate hidden sm:inline">
                      {span.service_name}
                    </span>
                  </div>
                  {/* Timeline track */}
                  <div className="flex-1 relative h-9 flex items-center pr-3">
                    {ticks.slice(1, -1).map((t) => (
                      <span
                        key={t}
                        className="absolute top-0 bottom-0 w-px bg-edge-soft"
                        style={{ left: `${t * 100}%` }}
                      />
                    ))}
                    <div
                      className="absolute h-3.5 rounded-sm flex items-center"
                      style={{
                        left: `${leftPct}%`,
                        width: `${widthPct}%`,
                        background: color,
                        opacity: span.status === 'error' ? 1 : 0.85,
                      }}
                    />
                    <span
                      className="absolute text-[10px] font-mono text-neutral-400"
                      style={{
                        left: `min(${leftPct + widthPct}% + 6px, calc(100% - 48px))`,
                      }}
                    >
                      {fmtMs(span.duration_ms)}
                    </span>
                  </div>
                </summary>
                {/* Expanded detail */}
                <div className="bg-ink px-4 py-3 pl-8 text-xs">
                  <div className="flex flex-wrap gap-x-6 gap-y-1 text-neutral-400 mb-2">
                    <span>kind <span className="font-mono text-neutral-300">{span.kind}</span></span>
                    <span>
                      status{' '}
                      <span className={span.status === 'error' ? 'text-rose-300' : 'text-emerald-300'}>
                        {span.status}
                      </span>
                    </span>
                    <span>span <span className="font-mono text-neutral-300">{span.span_id}</span></span>
                  </div>
                  {span.status_message && (
                    <div className="text-rose-300/80 mb-2">{span.status_message}</div>
                  )}
                  {Object.keys(span.attributes).length > 0 && (
                    <div className="grid sm:grid-cols-2 gap-x-6 gap-y-0.5">
                      {Object.entries(span.attributes).map(([k, v]) => (
                        <div key={k} className="flex gap-2 font-mono">
                          <span className="text-neutral-600">{k}</span>
                          <span className="text-neutral-300 truncate">{String(v)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </details>
            );
          })}
        </div>
      </main>
    </div>
  );
}
