#!/usr/bin/env node
// Renders the small court dots for the map as PNGs (1x/2x/3x) into assets/map/.
// Native marker images are far cheaper than custom React views, which is what
// keeps zooming smooth with hundreds of courts on screen.
//
// Usage (from mobile/):  npm run make-map-dots     (re-run after changing sport colours)
import { mkdirSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

import { SPORTS } from '../src/features/courts/sports.ts';

const OUT = new URL('../assets/map/', import.meta.url);
mkdirSync(OUT, { recursive: true });

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const WHITE = [255, 255, 255];
const INK = [20, 24, 28];

/** rings: [radius in pt, rgb] from outside in; size in pt. Anti-aliased by 4×4 supersampling. */
function render(sizePt, scale, rings) {
  const n = sizePt * scale;
  const rgba = Buffer.alloc(n * n * 4);
  const c = n / 2;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < 4; sy++) {
        for (let sx = 0; sx < 4; sx++) {
          const d = Math.hypot(x + (sx + 0.5) / 4 - c, y + (sy + 0.5) / 4 - c) / scale;
          // innermost ring that contains this sample wins
          let color = null;
          for (const [radius, rgb] of rings) if (d <= radius) color = rgb;
          if (color) {
            r += color[0]; g += color[1]; b += color[2]; a++;
          }
        }
      }
      const i = (y * n + x) * 4;
      if (a) {
        rgba[i] = Math.round(r / a);
        rgba[i + 1] = Math.round(g / a);
        rgba[i + 2] = Math.round(b / a);
        rgba[i + 3] = Math.round((a / 16) * 255);
      }
    }
  }
  return png(n, n, rgba);
}

function png(w, h, rgba) {
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const rows = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) rgba.copy(rows, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

let count = 0;
for (const [sport, meta] of Object.entries(SPORTS)) {
  const color = hex(meta.color);
  for (const scale of [1, 2, 3]) {
    const suffix = scale === 1 ? '' : `@${scale}x`;
    // Plain court: 14 pt dot with a white edge (readable on light and dark maps).
    writeFileSync(new URL(`dot-${sport}${suffix}.png`, OUT), render(14, scale, [[7, WHITE], [5, color]]));
    // Your community: bigger, with a dark ring inside the white edge.
    writeFileSync(new URL(`joined-${sport}${suffix}.png`, OUT), render(20, scale, [[10, WHITE], [8.5, INK], [6, color]]));
    count += 2;
  }
}
console.log(`Wrote ${count} images to assets/map/`);
