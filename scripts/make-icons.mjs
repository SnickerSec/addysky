// Generates AstraCase PWA icons as PNGs with zero dependencies (pure zlib PNG encoder).
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

const CRC_TABLE = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};

function sample(u, v) {
  // u, v in [0,1]; returns [r,g,b]
  const x = u - 0.5;
  const y = v - 0.5;
  const r = Math.hypot(x, y);
  // background: midnight indigo with violet nebula glow
  let R = 11 + 40 * Math.max(0, 0.6 - Math.hypot(x - 0.18, y + 0.2)) ;
  let G = 14 + 30 * Math.max(0, 0.6 - Math.hypot(x - 0.18, y + 0.2));
  let B = 23 + 110 * Math.max(0, 0.6 - Math.hypot(x - 0.18, y + 0.2));
  // orbit ring
  const ring = Math.abs(Math.hypot(x / 1.0, y / 0.42) - 0.33);
  const rot = 0;
  void rot;
  if (ring < 0.012) {
    const a = 1 - ring / 0.012;
    R += (129 - R) * a * 0.8;
    G += (140 - G) * a * 0.8;
    B += (248 - B) * a * 0.8;
  }
  // four-point star (astroid-like)
  const s = Math.pow(Math.abs(x), 0.5) + Math.pow(Math.abs(y), 0.5);
  const starEdge = 0.62;
  const glow = Math.max(0, 1 - r / 0.32);
  R += (251 - R) * glow * glow * 0.55;
  G += (191 - G) * glow * glow * 0.55;
  B += (36 - B) * glow * glow * 0.55;
  if (s < starEdge) {
    const t = Math.min(1, (starEdge - s) / 0.04);
    const core = Math.max(0, 1 - r / 0.09);
    const cr = 251 + (255 - 251) * core;
    const cg = 191 + (250 - 191) * core;
    const cb = 36 + (230 - 36) * core;
    R += (cr - R) * t;
    G += (cg - G) * t;
    B += (cb - B) * t;
  }
  // tiny stars
  const pts = [
    [0.2, 0.22, 0.012],
    [0.8, 0.18, 0.009],
    [0.78, 0.8, 0.011],
    [0.15, 0.75, 0.008],
  ];
  for (const [px, py, pr] of pts) {
    const d = Math.hypot(u - px, v - py);
    if (d < pr) {
      const a = 1 - d / pr;
      R += (255 - R) * a;
      G += (255 - G) * a;
      B += (255 - B) * a;
    }
  }
  return [R, G, B];
}

function png(size, file) {
  const SS = 3;
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0;
      for (let sy = 0; sy < SS; sy++)
        for (let sx = 0; sx < SS; sx++) {
          const [R, G, B] = sample((x + (sx + 0.5) / SS) / size, (y + (sy + 0.5) / SS) / size);
          r += R; g += G; b += B;
        }
      const o = y * (size * 4 + 1) + 1 + x * 4;
      raw[o] = Math.min(255, r / (SS * SS));
      raw[o + 1] = Math.min(255, g / (SS * SS));
      raw[o + 2] = Math.min(255, b / (SS * SS));
      raw[o + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const out = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  writeFileSync(file, out);
  console.log('wrote', file);
}

mkdirSync('public/icons', { recursive: true });
png(192, 'public/icons/icon-192.png');
png(512, 'public/icons/icon-512.png');
png(512, 'public/icons/maskable-512.png');
png(180, 'public/icons/apple-touch-icon.png');
