import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const PUBLIC_DIR = path.join(process.cwd(), 'public');
const OUT_ROOT = path.join(PUBLIC_DIR, 'webp');

const JOBS = [
  { group: 'assets', widths: [480, 560, 900] },
  { group: 'Character', widths: [240, 480, 560, 720] },
];

async function run() {
  const start = Date.now();
  let generated = 0;
  let skipped = 0;
  let totalBytes = 0;

  for (const { group, widths } of JOBS) {
    const srcDir = path.join(PUBLIC_DIR, group);
    if (!fs.existsSync(srcDir)) continue;

    const outDir = path.join(OUT_ROOT, group);
    fs.mkdirSync(outDir, { recursive: true });

    const files = fs.readdirSync(srcDir).filter((f) => f.endsWith('.png'));

    await Promise.all(
      files.map(async (file) => {
        const srcPath = path.join(srcDir, file);
        const srcStat = fs.statSync(srcPath);
        const baseName = file.slice(0, -4).normalize('NFC');

        for (const width of widths) {
          const outPath = path.join(outDir, `${baseName}-${width}.webp`);
          if (fs.existsSync(outPath)) {
            const outStat = fs.statSync(outPath);
            if (outStat.mtimeMs >= srcStat.mtimeMs) {
              skipped += 1;
              totalBytes += outStat.size;
              continue;
            }
          }

          const buf = await sharp(srcPath)
            .resize({ width, withoutEnlargement: true })
            .webp({ quality: 82, alphaQuality: 88, effort: 4 })
            .toBuffer();

          fs.writeFileSync(outPath, buf);
          generated += 1;
          totalBytes += buf.byteLength;
        }
      })
    );
  }

  const elapsed = ((Date.now() - start) / 1000).toFixed(2);
  console.log(
    `[optimize-images] Done in ${elapsed}s — generated: ${generated}, cached: ${skipped}, total WebP size: ${(
      totalBytes /
      (1024 * 1024)
    ).toFixed(2)} MB`
  );
}

run().catch((err) => {
  console.error('[optimize-images] Failed:', err);
  process.exit(1);
});
