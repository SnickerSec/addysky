// Draws the AddySky app icon (a ringed planet with the AddySky sparkle) and writes every size.
//
//   npm run icons
//
// The SVG is written directly. The PNGs are rendered in headless Chromium, so this needs
// Playwright, which isn't a project dependency: `npx -y playwright@1 install chromium` once,
// or set PLAYWRIGHT_MODULE to an existing playwright install's index.mjs.
// Maskable icons shrink the artwork to 80% so Android's round and squircle masks don't clip it.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const art = (scale = 1) => `
<defs>
  <radialGradient id="bg" cx="70%" cy="22%" r="95%">
    <stop offset="0" stop-color="#2B2F72"/><stop offset=".45" stop-color="#141838"/><stop offset="1" stop-color="#080A14"/>
  </radialGradient>
  <radialGradient id="neb" cx="20%" cy="85%" r="55%">
    <stop offset="0" stop-color="#F472B6" stop-opacity=".22"/><stop offset="1" stop-color="#F472B6" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="planet" cx="34%" cy="30%" r="80%">
    <stop offset="0" stop-color="#E0E7FF"/><stop offset=".22" stop-color="#A5B4FC"/><stop offset=".55" stop-color="#5B5BD6"/><stop offset=".85" stop-color="#23206B"/><stop offset="1" stop-color="#120F3A"/>
  </radialGradient>
  <linearGradient id="ring" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#F59E0B"/><stop offset=".35" stop-color="#FDE68A"/><stop offset=".6" stop-color="#FBBF24"/><stop offset="1" stop-color="#B45309"/>
  </linearGradient>
  <radialGradient id="glow" cx="50%" cy="50%" r="50%">
    <stop offset="0" stop-color="#FBBF24" stop-opacity=".35"/><stop offset="1" stop-color="#FBBF24" stop-opacity="0"/>
  </radialGradient>
  <clipPath id="front"><rect x="-600" y="0" width="1200" height="600"/></clipPath>
  <clipPath id="disc"><circle cx="0" cy="0" r="215"/></clipPath>
</defs>
<rect width="1024" height="1024" fill="url(#bg)"/>
<rect width="1024" height="1024" fill="url(#neb)"/>
<g fill="#fff">
  <circle cx="150" cy="190" r="5" opacity=".8"/><circle cx="260" cy="120" r="3" opacity=".6"/>
  <circle cx="880" cy="560" r="4" opacity=".7"/><circle cx="120" cy="620" r="3.5" opacity=".6"/>
  <circle cx="820" cy="880" r="5" opacity=".75"/><circle cx="300" cy="900" r="3" opacity=".5"/>
  <circle cx="930" cy="330" r="3" opacity=".55"/><circle cx="560" cy="110" r="2.5" opacity=".5"/>
</g>
<g transform="translate(512 512) scale(${scale}) translate(-512 -512)">
  <circle cx="512" cy="540" r="330" fill="url(#glow)"/>
  <g transform="translate(512 548) rotate(-18)">
    <!-- back of the ring -->
    <ellipse rx="372" ry="96" fill="none" stroke="url(#ring)" stroke-width="34" opacity=".55"/>
    <!-- planet -->
    <g transform="rotate(18)">
      <circle r="215" fill="url(#planet)"/>
      <g clip-path="url(#disc)" fill="none" stroke="#C7D2FE" stroke-opacity=".16" stroke-width="16">
        <path d="M-240 -70 Q0 -40 240 -110"/><path d="M-240 10 Q0 40 240 -30"/><path d="M-240 95 Q0 120 240 55"/>
      </g>
    </g>
    <!-- front of the ring, over the planet -->
    <ellipse rx="372" ry="96" fill="none" stroke="url(#ring)" stroke-width="34" clip-path="url(#front)"/>
    <ellipse rx="372" ry="96" fill="none" stroke="#FFF7D6" stroke-opacity=".55" stroke-width="5" clip-path="url(#front)"/>
  </g>
  <!-- the AddySky sparkle -->
  <g transform="translate(770 245)">
    <circle r="70" fill="url(#glow)"/>
    <path d="M0 -92 C9 -26 26 -9 92 0 C26 9 9 26 0 92 C-9 26 -26 9 -92 0 C-26 -9 -9 -26 0 -92Z" fill="#FDE68A"/>
    <circle r="12" fill="#FFFBEB"/>
  </g>
</g>`;
const svg = (scale = 1, rounded = false) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">${rounded ? '<clipPath id="r"><rect width="1024" height="1024" rx="224"/></clipPath><g clip-path="url(#r)">' : ''}${art(scale)}${rounded ? '</g>' : ''}</svg>`;

const dir = new URL('../public/icons/', import.meta.url);
writeFileSync(new URL('icon.svg', dir), svg(1, true));

const PNGS = [
  { file: 'icon-192.png', size: 192, scale: 1 },
  { file: 'icon-512.png', size: 512, scale: 1 },
  { file: 'apple-touch-icon.png', size: 180, scale: 1 },
  { file: 'maskable-512.png', size: 512, scale: 0.8 },
];

const mod = process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : 'playwright';
const { chromium } = await import(mod);
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
for (const { file, size, scale } of PNGS) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<body style="margin:0">${svg(scale).replace('<svg ', `<svg width="${size}" height="${size}" `)}</body>`);
  await page.screenshot({ path: new URL(file, dir).pathname });
  await page.close();
  console.log('wrote', file);
}
await browser.close();
