'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function SeedButton({ label = 'Load sample traces' }: { label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const seed = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/seed', { method: 'POST' });
      if (!res.ok) throw new Error('Seed failed');
      router.refresh();
    } catch {
      alert('Could not load sample traces.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      onClick={seed}
      disabled={busy}
      className="px-3 h-9 rounded-lg bg-brand text-ink text-sm font-semibold hover:bg-brand/90 disabled:opacity-50 transition-colors"
    >
      {busy ? 'Generating…' : label}
    </button>
  );
}
