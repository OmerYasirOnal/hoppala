/** Draws every icon and launch image from the game's own shapes: PWA, iOS, Android, Play. Run `pnpm icons`; commit output. */
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import sharp from 'sharp';

// the sources import each other without an extension, the way Vite wants them
registerHooks({
  resolve(id, context, next) {
    try {
      return next(id, context);
    } catch {
      return next(`${id}.ts`, context);
    }
  },
});
const { figure } = await import('../src/ui/icons.ts');
const { INK, PLATFORMS } = await import('../src/render/look.ts');

const SKY = '#46b2e2'; // the launch color, also in index.html, capacitor.config.ts and android colors.xml
const RINGS = ['#2f7bf0', '#4a90f6', '#72adfb', '#a9d5ff'];
const ANDROID = 'android/app/src/main/res';
const IOS = 'ios/App/App/Assets.xcassets';

const rings = `<rect width="512" height="512" fill="${RINGS[0]}"/>${[540, 420, 300].map((r, i) => `<circle cx="256" cy="650" r="${r}" fill="${RINGS[i + 1]}"/>`).join('')}`;
/** Hoppala over a platform; `size` is its height in a 512 box around (256, 256). */
const art = (size) => {
  const k = size / 74;
  return `<g transform="translate(${256 + 8 * k} ${256 + 17 * k}) scale(${k})">
<rect x="-34" y="4" width="60" height="14" rx="7" fill="${PLATFORMS.static.body}" stroke="${INK}" stroke-width="2.2"/><rect x="-32.4" y="5.2" width="56.8" height="4.8" rx="2.4" fill="${PLATFORMS.static.cap}"/>
<g transform="rotate(6) translate(0 -3)">${figure('calm')}</g></g>`;
};
const box = (inner, clip = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${clip}${inner}</svg>\n`;

const full = box(rings + art(430));
const rounded = (r) => box(`<g clip-path="url(#c)">${rings}${art(r > 200 ? 340 : 430)}</g>`, `<clipPath id="c"><rect width="512" height="512" rx="${r}"/></clipPath>`);
const maskable = box(rings + art(320)); // inside the circle no launcher mask clips
const foreground = box(art(270)); // 66 of the 108 dp of an adaptive layer are always visible
const splash = box(`<rect width="512" height="512" fill="${SKY}"/>${art(100)}`); // cropped to the middle on a phone

const draw = (svg, px) => sharp(Buffer.from(svg), { density: Math.min(2400, (72 * px) / 512 * 2) }).resize(px, px);
const save = async (image, file) => {
  writeFileSync(file, await image.png({ palette: false, compressionLevel: 9 }).toBuffer());
  console.log(file);
};

mkdirSync('public/icons', { recursive: true });
writeFileSync('public/icon.svg', rounded(112));
await save(draw(rounded(112), 192), 'public/icons/icon-192.png');
await save(draw(rounded(112), 512), 'public/icons/icon-512.png');
await save(draw(maskable, 512), 'public/icons/maskable-512.png');
// the stores and iOS round the corners themselves and reject transparency
await save(draw(full, 180).removeAlpha(), 'public/icons/apple-touch-icon.png');
for (const file of ['public/icons/store-1024.png', 'assets/icon-only.png', `${IOS}/AppIcon.appiconset/AppIcon-512@2x.png`]) {
  await save(draw(full, 1024).removeAlpha(), file);
}
await save(draw(full, 512).removeAlpha(), 'store/play/icon-512.png');

await save(draw(splash, 2732).removeAlpha(), 'assets/splash.png');
// iOS shows Hoppala alone, centred at 240 points on the storyboard's sky: a full-screen bitmap is over
// the launch screen's memory limit and comes out black.
const launch = box(`<rect width="512" height="512" fill="${SKY}"/>${art(380)}`);
for (const file of readdirSync(`${IOS}/Splash.imageset`).filter((f) => f.endsWith('.png'))) {
  await save(draw(launch, 240 * Number(/@(\d)x/.exec(file)?.[1] ?? 1)).removeAlpha(), `${IOS}/Splash.imageset/${file}`);
}

const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
for (const [name, scale] of Object.entries(densities)) {
  const dir = `${ANDROID}/mipmap-${name}`;
  await save(draw(rounded(112), 48 * scale), `${dir}/ic_launcher.png`);
  await save(draw(rounded(256), 48 * scale), `${dir}/ic_launcher_round.png`);
  await save(draw(foreground, 108 * scale), `${dir}/ic_launcher_foreground.png`);
}
// adaptive background: the same rings as a vector (circles as arcs)
const ring = (r, color) => `    <path android:fillColor="${color}" android:pathData="M${256 - r},650a${r},${r} 0 1,1 ${2 * r},0a${r},${r} 0 1,1 ${-2 * r},0z" />`;
writeFileSync(`${ANDROID}/drawable/ic_launcher_background.xml`, `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp"
    android:viewportWidth="512" android:viewportHeight="512">
    <path android:fillColor="${RINGS[0]}" android:pathData="M0,0h512v512h-512z" />
${ring(540, RINGS[1])}
${ring(420, RINGS[2])}
${ring(300, RINGS[3])}
</vector>
`);
// the generated splash files keep their sizes; only the picture changes
for (const dir of readdirSync(ANDROID).filter((d) => d.startsWith('drawable'))) {
  const file = `${ANDROID}/${dir}/splash.png`;
  if (!existsSync(file)) continue;
  const { width, height } = await sharp(file).metadata();
  writeFileSync(file, await sharp('assets/splash.png').resize(width, height, { fit: 'cover' }).png().toBuffer());
}
