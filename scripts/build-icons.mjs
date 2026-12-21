/** Renders public/icon.svg to the PWA PNG set and the Android launcher and splash images. Run `pnpm icons`; commit output. */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

mkdirSync('public/icons', { recursive: true });
const jobs = [
  ['public/icons/icon-192.png', 192],
  ['public/icons/icon-512.png', 512],
  ['public/icons/apple-touch-icon.png', 180],
];
for (const [out, size] of jobs) {
  await sharp('public/icon.svg').resize(size, size).png().toFile(out);
  console.log(`${out} (${size}x${size})`);
}

// maskable: full-bleed background; art scaled into the ~80% safe zone so
// circular launcher masks never clip it.
const art = await sharp('public/icon.svg').resize(410, 410).png().toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 4, background: '#0b1220' } })
  .composite([{ input: art, gravity: 'centre' }])
  .png()
  .toFile('public/icons/maskable-512.png');
console.log('public/icons/maskable-512.png (512x512, safe-zone)');

// App Store icon: 1024x1024, flattened onto the app background (no alpha —
// App Store Connect rejects icons with a transparency channel).
const storeArt = await sharp('public/icon.svg').resize(1024, 1024).png().toBuffer();
await sharp({ create: { width: 1024, height: 1024, channels: 4, background: '#0b1220' } })
  .composite([{ input: storeArt, gravity: 'centre' }])
  .flatten({ background: '#0b1220' })
  .removeAlpha()
  .png()
  .toFile('public/icons/store-1024.png');
console.log('public/icons/store-1024.png (1024x1024, flattened, no alpha)');

// Android launcher icons and splash screens, from the same art.
const RES = 'android/app/src/main/res';
const fromSvg = (s, px) => sharp(Buffer.from(s), { density: 288 }).resize(px, px).png();
const svg = readFileSync('public/icon.svg', 'utf8');
// adaptive foreground: only the ball and platform, centred inside the 66/108 dp circle no launcher mask clips
const foreground = svg
  .replace('viewBox="0 0 512 512"', 'viewBox="-51 -32 614 614"')
  .replace(/<rect width="512"[^>]*\/>/, '');
const round = svg.replace('rx="96"', 'rx="256"');
const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
for (const [name, scale] of Object.entries(densities)) {
  const dir = `${RES}/mipmap-${name}`;
  await fromSvg(svg, 48 * scale).toFile(`${dir}/ic_launcher.png`);
  await fromSvg(round, 48 * scale).toFile(`${dir}/ic_launcher_round.png`);
  await fromSvg(foreground, 108 * scale).toFile(`${dir}/ic_launcher_foreground.png`);
}
// the generated splash files keep their sizes; only the picture changes
for (const dir of readdirSync(RES).filter((d) => d.startsWith('drawable'))) {
  const file = `${RES}/${dir}/splash.png`;
  if (!existsSync(file)) continue;
  const { width, height } = await sharp(file).metadata();
  writeFileSync(file, await sharp('assets/splash.png').resize(width, height, { fit: 'cover' }).png().toBuffer());
}
console.log(`${RES} (launcher icons, splash screens)`);
