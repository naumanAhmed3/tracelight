/** Format a millisecond duration compactly. */
export function fmtMs(ms: number): string {
  if (ms < 1) return `${Math.round(ms * 1000)}µs`;
  if (ms < 1000) return `${ms < 10 ? ms.toFixed(1) : Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

/** Relative time from a unix-ms timestamp. */
export function relativeTime(unixMs: number): string {
  const diff = Date.now() - unixMs;
  const min = 60_000;
  const hour = 60 * min;
  if (diff < min) return 'just now';
  if (diff < hour) return `${Math.round(diff / min)}m ago`;
  if (diff < 24 * hour) return `${Math.round(diff / hour)}h ago`;
  return `${Math.round(diff / (24 * hour))}d ago`;
}

/** Deterministic, legible colour per service. */
export function serviceColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0;
  return `hsl(${Math.abs(h) % 360} 62% 62%)`;
}

export function percent(n: number): string {
  return `${(n * 100).toFixed(n > 0 && n < 0.01 ? 2 : 1)}%`;
}
