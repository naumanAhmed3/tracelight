import { NextResponse } from 'next/server';
import { parseOtlp } from '@/lib/otlp';
import { insertSpans } from '@/lib/repo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// POST /v1/traces — the OpenTelemetry OTLP/HTTP JSON endpoint. Point
// an OTel SDK or Collector here and traces flow straight in.
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON' }, { status: 400 });
  }

  let spans;
  try {
    spans = parseOtlp(body);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : 'Could not parse OTLP payload' },
      { status: 400 },
    );
  }

  const accepted = await insertSpans(spans);
  return NextResponse.json({ accepted }, { status: 202 });
}
