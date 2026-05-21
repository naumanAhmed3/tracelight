import type { Metadata } from 'next';
import { getServiceStats } from '@/lib/repo';
import type { ServiceStat } from '@/lib/types';
import { fmtMs, percent, serviceColor } from '@/lib/format';
import { Nav } from '../nav';
import { SeedButton } from '../seed-button';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Services — Tracelight' };

export default async function ServicesPage() {
  let services: ServiceStat[] = [];
  let dbError = false;
  try {
    services = await getServiceStats();
  } catch {
    dbError = true;
  }

  const maxP95 = Math.max(1, ...services.map((s) => s.p95));

  return (
    <div className="min-h-screen">
      <Nav active="services" />
      <main className="max-w-6xl mx-auto px-6 py-6">
        <div className="flex items-start justify-between gap-4 flex-wrap mb-5">
          <div>
            <h1 className="text-lg font-semibold">Services</h1>
            <p className="text-sm text-neutral-500 mt-0.5">
              Latency percentiles and error rate per service, across every span.
            </p>
          </div>
          <SeedButton />
        </div>

        {dbError || services.length === 0 ? (
          <div className="bg-surface rounded-xl ring-1 ring-edge py-16 text-center text-sm text-neutral-600">
            {dbError ? 'Database not connected.' : 'No spans yet — load sample traces.'}
          </div>
        ) : (
          <div className="bg-surface rounded-xl ring-1 ring-edge overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider text-neutral-500 border-b border-edge-soft">
                  <th className="text-left font-medium px-4 py-2.5">Service</th>
                  <th className="text-left font-medium px-4 py-2.5">Spans</th>
                  <th className="text-left font-medium px-4 py-2.5">Error rate</th>
                  <th className="text-left font-medium px-4 py-2.5 hidden sm:table-cell">p50</th>
                  <th className="text-left font-medium px-4 py-2.5 w-[34%]">p95</th>
                  <th className="text-left font-medium px-4 py-2.5 hidden md:table-cell">p99</th>
                </tr>
              </thead>
              <tbody>
                {services.map((s) => (
                  <tr key={s.service_name} className="border-b border-edge-soft last:border-0">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ background: serviceColor(s.service_name) }}
                        />
                        <span className="font-mono text-[13px]">{s.service_name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-neutral-400">{s.span_count}</td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`font-mono text-xs ${
                          s.errorRate > 0 ? 'text-rose-300' : 'text-emerald-300'
                        }`}
                      >
                        {percent(s.errorRate)}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-neutral-400 hidden sm:table-cell">
                      {fmtMs(s.p50)}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-ink overflow-hidden">
                          <div
                            className="h-full"
                            style={{
                              width: `${(s.p95 / maxP95) * 100}%`,
                              background: serviceColor(s.service_name),
                            }}
                          />
                        </div>
                        <span className="font-mono text-xs text-neutral-400 w-14 text-right">
                          {fmtMs(s.p95)}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-neutral-400 hidden md:table-cell">
                      {fmtMs(s.p99)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
