import sharp from 'sharp';
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';

// Keep source assets untouched: the viewer uses these web-sized derivatives,
// while the lightbox and editor retain the original files.
const content = JSON.parse(await readFile('public/portfolio-content.json', 'utf8'));
const sources = new Set();
for (const project of content.projects) {
  if (project.image) sources.add(project.image);
  for (const item of [...(project.images ?? []), ...(project.detailImages ?? [])]) {
    if (item.kind !== 'video') sources.add(item.src);
  }
}
await mkdir('public/optimized', { recursive: true });
const manifest = {};
const dimensions = {};
let before = 0, after = 0;
for (const src of sources) {
  if (!src.startsWith('/') || !/\.(png|jpe?g|webp)$/i.test(src)) continue;
  const input = path.join('public', src.slice(1));
  const metadata = await sharp(input).rotate().metadata();
  const rotated = [5, 6, 7, 8].includes(metadata.orientation);
  dimensions[src] = { width: rotated ? metadata.height : metadata.width, height: rotated ? metadata.width : metadata.height };
  const name = createHash('sha256').update(src).digest('hex').slice(0, 16);
  const output = `/optimized/${name}.webp`;
  await sharp(input).rotate().resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true }).webp({ quality: 83, effort: 5 }).toFile('public' + output);
  const originalSize = (await stat(input)).size;
  const optimizedSize = (await stat('public' + output)).size;
  manifest[src] = optimizedSize < originalSize ? output : src;
  before += originalSize;
  after += Math.min(originalSize, optimizedSize);
}
await writeFile('public/optimized-images.json', JSON.stringify(manifest, null, 2) + '\n');
await writeFile('public/image-dimensions.json', JSON.stringify(dimensions, null, 2) + '\n');
console.log(JSON.stringify({ images: Object.keys(manifest).length, before, after, reduction: ((1 - after / before) * 100).toFixed(1) + '%' }));
