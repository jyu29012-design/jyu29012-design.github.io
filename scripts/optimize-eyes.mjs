import sharp from 'sharp';
import { readdir, stat } from 'node:fs/promises';
let before = 0, after = 0;
for (const file of await readdir('public/eyeball')) {
  if (!file.endsWith('.gif')) continue;
  const input = `public/eyeball/${file}`;
  const output = input.replace(/\.gif$/, '.webp');
  await sharp(input, { animated: true }).resize({ width: 176, withoutEnlargement: true }).webp({ quality: 72, effort: 3 }).toFile(output);
  before += (await stat(input)).size;
  after += (await stat(output)).size;
}
console.log({ before, after });
