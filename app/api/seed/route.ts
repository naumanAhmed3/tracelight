import { NextResponse } from 'next/server';
import { buildSampleTraces } from '@/lib/sample';
import { clearAll, insertSpans } from '@/lib/repo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// POST /api/seed — replace the store with a fresh set of realistic
// microservice traces. Used by the dashboard's "Load sample traces".
export async function POST() {
  try {
    await clearAll();
    const spans = buildSampleTraces(24);
    await insertSpans(spans);
    return NextResponse.json({ seeded: spans.length });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : 'Seed failed' },
      { status: 500 },
    );
  }
}
