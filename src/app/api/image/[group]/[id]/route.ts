import fs from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import sharp from 'sharp';

const ALLOWED_GROUPS = new Set(['assets', 'Character']);
const ALLOWED_WIDTHS = new Set([240, 480, 560, 720, 900]);

const webpCache = new Map<string, Buffer>();

function isSafeName(name: string): boolean {
  return !name.includes('/') && !name.includes('\\') && !name.includes('..');
}

function resolvePrebuiltWebp(group: string, rawId: string, width: number): string | null {
  const nfc = rawId.normalize('NFC');
  if (!isSafeName(nfc)) return null;
  const candidate = path.join(process.cwd(), 'public', 'webp', group, `${nfc}-${width}.webp`);
  return fs.existsSync(candidate) ? candidate : null;
}

function resolvePngPath(group: string, rawId: string): string | null {
  const dir = path.join(process.cwd(), 'public', group);
  const candidates = [
    `${rawId}.png`,
    `${rawId.normalize('NFC')}.png`,
    `${rawId.normalize('NFD')}.png`,
  ];

  for (const name of candidates) {
    if (!isSafeName(name)) return null;
    const full = path.join(dir, name);
    if (fs.existsSync(full)) {
      return full;
    }
  }
  return null;
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ group: string; id: string }> }
) {
  const { group, id } = await context.params;
  if (!ALLOWED_GROUPS.has(group)) {
    return NextResponse.json({ error: 'Invalid asset group' }, { status: 400 });
  }

  const decodedId = decodeURIComponent(id);
  const requestedWidth = Number(request.nextUrl.searchParams.get('w') ?? '560');
  const width = ALLOWED_WIDTHS.has(requestedWidth) ? requestedWidth : 560;

  const cacheKey = `${group}:${decodedId.normalize('NFC')}:${width}`;
  let buffer = webpCache.get(cacheKey);

  if (!buffer) {
    // 1. Fast path: serve build-time pre-generated WebP directly from disk (zero CPU!)
    const prebuiltPath = resolvePrebuiltWebp(group, decodedId, width);
    if (prebuiltPath) {
      buffer = fs.readFileSync(/*turbopackIgnore: true*/ prebuiltPath);
    } else {
      // 2. Fallback: on-the-fly Sharp conversion for newly added dev PNGs
      const filePath = resolvePngPath(group, decodedId);
      if (!filePath) {
        return NextResponse.json({ error: 'Image not found' }, { status: 404 });
      }
      buffer = await sharp(filePath)
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: 82, alphaQuality: 88 })
        .toBuffer();
    }

    webpCache.set(cacheKey, buffer);
  }

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type': 'image/webp',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
