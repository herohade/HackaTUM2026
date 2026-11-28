#!/usr/bin/env node
// Renders every non-live map marker as PNGs (1x/2x/3x) into assets/map/:
//   dot-<sport>     court, zoomed out            joined-<sport>     your community, zoomed out
//   pin-<sport>     court, zoomed in             joined-pin-<sport> your community, zoomed in
//   group-<label>   bubble for several courts (2…9, 10+, 25+, 50+, 100+, 250+)
// Native marker images cost the map almost nothing; custom React views have
// to be drawn into bitmaps one by one, which is what made zooming lag.
//
// Usage (from mobile/):  npm run make-map-dots     (re-run after changing sport colours)
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

import { SPORTS } from '../src/features/courts/sports.ts';

const OUT = new URL('../assets/map/', import.meta.url);
mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(OUT)) if (f.endsWith('.png')) rmSync(new URL(f, OUT));

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const WHITE = [255, 255, 255];
const INK = [20, 24, 28];
const EDGE = [200, 204, 206];

// ---------- shapes: (x, y in pt from the centre) → inside? ----------

const circle = (r) => (x, y) => Math.hypot(x, y) <= r;

function segDist(px, py, [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

/** Rounded "seven-segment" digits on a 4×7 grid, drawn as thick strokes. */
const GLYPHS = {
  0: [[[0, 0], [4, 0], [4, 7], [0, 7], [0, 0]]],
  1: [[[1, 1.2], [2.4, 0], [2.4, 7]]],
  2: [[[0, 0], [4, 0], [4, 3.5], [0, 3.5], [0, 7], [4, 7]]],
  3: [[[0, 0], [4, 0], [4, 7], [0, 7]], [[0.8, 3.5], [4, 3.5]]],
  4: [[[0, 0], [0, 3.5], [4, 3.5]], [[4, 0], [4, 7]]],
  5: [[[4, 0], [0, 0], [0, 3.5], [4, 3.5], [4, 7], [0, 7]]],
  6: [[[4, 0], [0, 0], [0, 7], [4, 7], [4, 3.5], [0, 3.5]]],
  7: [[[0, 0], [4, 0], [4, 7]]],
  8: [[[0, 0], [4, 0], [4, 7], [0, 7], [0, 0]], [[0, 3.5], [4, 3.5]]],
  9: [[[4, 3.5], [0, 3.5], [0, 0], [4, 0], [4, 7], [0, 7]]],
  '+': [[[0, 3.5], [3.4, 3.5]], [[1.7, 1.8], [1.7, 5.2]]],
};
const ADVANCE = { '+': 3.4 };

/** Text as a shape, centred, `height` pt tall. */
function text(label, height) {
  const unit = height / 7;
  const stroke = 1.15 * unit;
  const gap = 1.9;
  const widths = [...label].map((ch) => ADVANCE[ch] ?? 4);
  const total = widths.reduce((s, w) => s + w, 0) + gap * (label.length - 1);
  const segments = [];
  let x0 = -total / 2;
  [...label].forEach((ch, i) => {
    for (const line of GLYPHS[ch]) {
      for (let k = 0; k < line.length - 1; k++) {
        const p = (pt) => [(x0 + pt[0]) * unit, (pt[1] - 3.5) * unit];
        segments.push([p(line[k]), p(line[k + 1])]);
      }
    }
    x0 += widths[i] + gap;
  });
  return (x, y) => segments.some(([a, b]) => segDist(x, y, a, b) <= stroke / 2);
}

// ---------- rasteriser + PNG encoder ----------

/** layers: [shape, rgb], bottom to top. 4×4 supersampling for smooth edges. */
function render(sizePt, scale, layers) {
  const n = Math.round(sizePt * scale);
  const rgba = Buffer.alloc(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < 4; sy++) {
        for (let sx = 0; sx < 4; sx++) {
          const px = (x + (sx + 0.5) / 4) / scale - sizePt / 2;
          const py = (y + (sy + 0.5) / 4) / scale - sizePt / 2;
          let color = null;
          for (const [shape, rgb] of layers) if (shape(px, py)) color = rgb;
          if (color) {
            r += color[0]; g += color[1]; b += color[2]; a++;
          }
        }
      }
      if (a) {
        const i = (y * n + x) * 4;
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

// ---------- the markers ----------

let count = 0;
function write(name, sizePt, layers) {
  for (const scale of [1, 2, 3]) {
    writeFileSync(new URL(`${name}${scale === 1 ? '' : `@${scale}x`}.png`, OUT), render(sizePt, scale, layers));
    count++;
  }
}

for (const [sport, meta] of Object.entries(SPORTS)) {
  const color = hex(meta.color);
  // White edges keep every marker readable on light and dark maps.
  write(`dot-${sport}`, 14, [[circle(7), WHITE], [circle(5), color]]);
  write(`joined-${sport}`, 20, [[circle(10), WHITE], [circle(8.5), INK], [circle(6), color]]);
  write(`pin-${sport}`, 22, [[circle(11), WHITE], [circle(9), color], [circle(3), WHITE]]);
  write(`joined-pin-${sport}`, 26, [[circle(13), WHITE], [circle(11.5), INK], [circle(9), color], [circle(3), WHITE]]);
}

// Group bubbles: always white with dark numbers (the map can be light or dark).
const GROUPS = [
  ...['2', '3', '4', '5', '6', '7', '8', '9'].map((l) => [l, 28]),
  ['10+', 34],
  ['25+', 36],
  ['50+', 38],
  ['100+', 42],
  ['250+', 44],
];
for (const [label, size] of GROUPS) {
  const r = size / 2;
  write(`group-${label.replace('+', 'plus')}`, size, [[circle(r), EDGE], [circle(r - 1), WHITE], [text(label, 9), INK]]);
}

console.log(`Wrote ${count} images to assets/map/`);
