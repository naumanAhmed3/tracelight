import Link from 'next/link';

export function Nav({ active }: { active: 'traces' | 'services' }) {
  return (
    <header className="border-b border-edge-soft sticky top-0 z-30 bg-ink/95 backdrop-blur">
      <div className="max-w-6xl mx-auto px-6 h-15 py-3 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid place-items-center w-8 h-8 rounded-lg bg-brand/15 ring-1 ring-brand/30">
              <svg viewBox="0 0 24 24" className="w-4.5 h-4.5 text-brand" fill="none"
                stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M3 6h13" /><path d="M3 12h8" /><path d="M3 18h17" />
              </svg>
            </span>
            <span className="font-semibold tracking-tight">Tracelight</span>
          </Link>
          <nav className="flex items-center gap-1 text-sm">
            <Link href="/" className={`px-2.5 py-1 rounded-md ${active === 'traces' ? 'text-white bg-surface-2' : 'text-neutral-400 hover:text-neutral-200'}`}>
              Traces
            </Link>
            <Link href="/services" className={`px-2.5 py-1 rounded-md ${active === 'services' ? 'text-white bg-surface-2' : 'text-neutral-400 hover:text-neutral-200'}`}>
              Services
            </Link>
          </nav>
        </div>
        <span className="text-[11px] font-mono text-neutral-600 hidden sm:block">
          OpenTelemetry trace viewer
        </span>
      </div>
    </header>
  );
}
