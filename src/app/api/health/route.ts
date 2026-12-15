import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json(
    { ok: true, service: 'ma-soi-1-dem', timestamp: Date.now() },
    { status: 200 }
  );
}
