import Link from 'next/link';
import { getStats, listTraces } from '@/lib/repo';
import type { TraceStats, TraceSummary } from '@/lib/types';
import { fmtMs, percent, relativeTime, serviceColor } from '@/lib/format';
import { Nav } from './nav';
import { SeedButton } from './seed-button';

export const dynamic = 'force-dynamic';

export default async function Page() {
  let stats: TraceStats | null = null;
  let traces: TraceSummary[] = [];
  let dbError: string | null = null;
  try {
    [stats, traces] = await Promise.all([getStats(), listTraces()]);
  } catch (e) {
    dbError = e instanceof Error ? e.message : 'Database unavailable';
  }

  const maxDuration = Math.max(1, ...traces.map((t) => t.duration_ms));

  return (
    <div className="min-h-screen">
      <Nav active="traces" />
      <main className="max-w-6xl mx-auto px-6 py-6">
        {dbError ? (
          <SetupNotice error={dbError} />
        ) : (
          <>
            <div className="flex items-start justify-between gap-4 flex-wrap mb-5">
              <div>
                <h1 className="text-lg font-semibold">Traces</h1>
                <p className="text-sm text-neutral-500 mt-0.5">
                  OpenTelemetry spans, grouped into traces and ranked by recency.
                </p>
              </div>
              <SeedButton />
            </div>

            <div className="grid grid-cols-3 md:grid-cols-7 gap-3">
              <Stat label="Traces" value={String(stats!.traces)} />
              <Stat label="Spans" value={String(stats!.spans)} />
              <Stat label="Services" value={String(stats!.services)} />
              <Stat
                label="Error rate"
                value={percent(stats!.errorRate)}
                tone={stats!.errorRate > 0 ? 'bad' : 'good'}
              />
              <Stat label="p50" value={fmtMs(stats!.p50)} />
              <Stat label="p95" value={fmtMs(stats!.p95)} tone="warn" />
              <Stat label="p99" value={fmtMs(stats!.p99)} tone="warn" />
            </div>

            <div className="mt-6 bg-surface rounded-xl ring-1 ring-edge overflow-hidden">
              {traces.length === 0 ? (
                <div className="py-16 text-center text-sm text-neutral-600">
                  No traces yet. Send OTLP spans to{' '}
                  <code className="font-mono text-neutral-400">/v1/traces</code>, or load
                  sample traces above.
                </div>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-[11px] uppercase tracking-wider text-neutral-500 border-b border-edge-soft">
                      <th className="text-left font-medium px-4 py-2.5">Root operation</th>
                      <th className="text-left font-medium px-4 py-2.5 w-[34%]">Duration</th>
                      <th className="text-left font-medium px-4 py-2.5 hidden sm:table-cell">Spans</th>
                      <th className="text-left font-medium px-4 py-2.5 hidden md:table-cell">Services</th>
                      <th className="text-left font-medium px-4 py-2.5">Status</th>
                      <th className="text-left font-medium px-4 py-2.5">When</th>
                    </tr>
                  </thead>
                  <tbody>
                    {traces.map((t) => (
                      <tr key={t.trace_id} className="border-b border-edge-soft last:border-0 hover:bg-surface-2 transition-colors">
                        <td className="px-4 py-2.5">
                          <Link href={`/traces/${t.trace_id}`} className="flex items-center gap-2 hover:text-brand">
                            <span className="w-2 h-2 rounded-full shrink-0" style={{ background: serviceColor(t.root_service) }} />
                            <span className="font-mono text-[13px] truncate">{t.root_name}</span>
                            <span className="text-neutral-600 text-xs">· {t.root_service}</span>
                          </Link>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-1.5 rounded-full bg-ink overflow-hidden">
                              <div
                                className={t.error_count > 0 ? 'bg-rose-400 h-full' : 'bg-brand h-full'}
                                style={{ width: `${(t.duration_ms / maxDuration) * 100}%` }}
                              />
                            </div>
                            <span className="font-mono text-xs text-neutral-400 w-16 text-right">
                              {fmtMs(t.duration_ms)}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 font-mono text-neutral-400 hidden sm:table-cell">{t.span_count}</td>
                        <td className="px-4 py-2.5 font-mono text-neutral-400 hidden md:table-cell">{t.service_count}</td>
                        <td className="px-4 py-2.5">
                          {t.error_count > 0 ? (
                            <span className="text-xs px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-300 ring-1 ring-rose-500/30">
                              {t.error_count} error{t.error_count > 1 ? 's' : ''}
                            </span>
                          ) : (
                            <span className="text-xs px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-300 ring-1 ring-emerald-500/30">
                              ok
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-neutral-500">{relativeTime(t.start_ms)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function Stat({
  label,
  value,
  tone = 'plain',
}: {
  label: string;
  value: string;
  tone?: 'plain' | 'good' | 'warn' | 'bad';
}) {
  const color =
    tone === 'good' ? 'text-emerald-300'
      : tone === 'warn' ? 'text-amber-300'
        : tone === 'bad' ? 'text-rose-300'
          : 'text-white';
  return (
    <div className="bg-surface rounded-xl ring-1 ring-edge p-3.5">
      <div className="text-[10px] uppercase tracking-wider text-neutral-500">{label}</div>
      <div className={`text-2xl font-semibold font-mono mt-1 ${color}`}>{value}</div>
    </div>
  );
}

function SetupNotice({ error }: { error: string }) {
  return (
    <div className="max-w-xl mx-auto mt-12 bg-surface rounded-xl ring-1 ring-amber-500/30 p-6">
      <h2 className="font-semibold text-amber-300">Database not connected</h2>
      <p className="text-sm text-neutral-400 mt-2 leading-relaxed">
        Tracelight needs a Postgres database. Set{' '}
        <code className="font-mono text-neutral-300">DATABASE_URL</code>, then apply the schema:
      </p>
      <pre className="mt-3 bg-ink rounded-lg p-3 text-xs font-mono text-neutral-400">
        node --env-file=.env.local scripts/migrate.mjs
      </pre>
      <p className="text-[11px] text-neutral-600 mt-3 font-mono">{error}</p>
    </div>
  );
}
