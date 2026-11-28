#!/usr/bin/env node
// Renders every native map marker as PNGs (1x/2x/3x) into assets/map/, in the
// white style of design "3 Map" (design/screens/Map.dc.html):
//   dot           quiet spot, zoomed out: small white dot, lavender ring
//   pin           quiet spot, zoomed in: the design's white "0" pin
//   joined-dot    your community, zoomed out (ink ring)
//   joined-pin    your community, zoomed in (ink ring)
//   group-<label> cluster: white bubble (a pill from "10+" on) with the count
//                 (2…9, 10+, 25+, 50+, 100+, 250+)
//   glow-<n>      heat glow under a live spot with n people (1…6+)
// and writes src/components/map-images.ts with the static requires React Native needs.
// Numbers are drawn from the app's Fredoka 600 font file, like the React pins.
// Native marker images cost the map almost nothing; custom React views have
// to be drawn into bitmaps one by one, which is what made zooming lag.
// Spots with people, a holding district, or the selected one are React views
// (components/map-location-empty/map-pins.tsx), not images.
//
// Usage (from mobile/):  npm run make-map-dots     (re-run after changing map colours)
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

import { GROUP_LABELS } from '../src/features/courts/clusters.ts';
import { colors } from '../src/theme/tokens.ts';

const OUT = new URL('../assets/map/', import.meta.url);
const TS_OUT = new URL('../src/components/map-images.ts', import.meta.url);
const FONT = new URL('../node_modules/@expo-google-fonts/fredoka/600SemiBold/Fredoka_600SemiBold.ttf', import.meta.url);
mkdirSync(OUT, { recursive: true });

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const rgb = (h) => [...hex(h), 255];

// ---------- shapes: (x, y in pt from the centre) → inside? ----------

const circle = (r, cx = 0, cy = 0) => (x, y) => Math.hypot(x - cx, y - cy) <= r;
/** A capsule `w` wide and `h` tall (a circle when w ≤ h), centred on (0, cy). */
function pill(w, h, cy = 0) {
  const r = h / 2;
  const half = Math.max(w / 2 - r, 0);
  return (x, y) => Math.hypot(Math.max(Math.abs(x) - half, 0), y - cy) <= r;
}

// ---------- text from the font file (TrueType outlines) ----------

/** Just enough TrueType to draw simple glyphs: cmap (format 4), hmtx, loca, glyf. */
function loadFont(buf) {
  const tables = {};
  for (let i = 0; i < buf.readUInt16BE(4); i++) {
    const o = 12 + i * 16;
    tables[buf.toString('latin1', o, o + 4)] = buf.readUInt32BE(o + 8);
  }
  const unitsPerEm = buf.readUInt16BE(tables.head + 18);
  const longLoca = buf.readInt16BE(tables.head + 50) === 1;
  const metrics = buf.readUInt16BE(tables.hhea + 34);

  // Character → glyph id, from the Windows Unicode BMP subtable.
  let cmap4 = -1;
  for (let i = 0; i < buf.readUInt16BE(tables.cmap + 2); i++) {
    const o = tables.cmap + 4 + i * 8;
    const sub = tables.cmap + buf.readUInt32BE(o + 4);
    if (buf.readUInt16BE(o) === 3 && buf.readUInt16BE(o + 2) === 1 && buf.readUInt16BE(sub) === 4) cmap4 = sub;
  }
  if (cmap4 < 0) throw new Error('Font has no Unicode cmap (format 4)');
  const segs = buf.readUInt16BE(cmap4 + 6) / 2;
  const ends = cmap4 + 14;
  const starts = ends + segs * 2 + 2;
  const deltas = starts + segs * 2;
  const offsets = deltas + segs * 2;
  function glyphId(code) {
    for (let i = 0; i < segs; i++) {
      if (code > buf.readUInt16BE(ends + i * 2)) continue;
      const start = buf.readUInt16BE(starts + i * 2);
      if (code < start) return 0;
      const delta = buf.readInt16BE(deltas + i * 2);
      const ro = buf.readUInt16BE(offsets + i * 2);
      if (ro === 0) return (code + delta) & 0xffff;
      const g = buf.readUInt16BE(offsets + i * 2 + ro + (code - start) * 2);
      return g === 0 ? 0 : (g + delta) & 0xffff;
    }
    return 0;
  }
  const advance = (g) => buf.readUInt16BE(tables.hmtx + Math.min(g, metrics - 1) * 4);
  const loca = (g) => (longLoca ? buf.readUInt32BE(tables.loca + g * 4) : buf.readUInt16BE(tables.loca + g * 2) * 2);

  /** A glyph's outline as closed polygons in font units (y up), quadratic curves flattened. */
  function outline(g) {
    const o = tables.glyf + loca(g);
    if (loca(g + 1) === loca(g)) return { contours: [], yMin: 0, yMax: 0 };
    const n = buf.readInt16BE(o);
    if (n < 0) throw new Error(`Glyph ${g} is composite; not supported`);
    const yMin = buf.readInt16BE(o + 4);
    const yMax = buf.readInt16BE(o + 8);
    const endPts = [];
    for (let i = 0; i < n; i++) endPts.push(buf.readUInt16BE(o + 10 + i * 2));
    const count = n ? endPts[n - 1] + 1 : 0;
    let p = o + 10 + n * 2;
    p += 2 + buf.readUInt16BE(p);
    const flags = [];
    while (flags.length < count) {
      const f = buf[p++];
      flags.push(f);
      if (f & 8) for (let r = buf[p++]; r > 0; r--) flags.push(f);
    }
    const coords = (shortBit, sameBit) => {
      const out = [];
      let v = 0;
      for (const f of flags) {
        if (f & shortBit) v += f & sameBit ? buf[p++] : -buf[p++];
        else if (!(f & sameBit)) (v += buf.readInt16BE(p)), (p += 2);
        out.push(v);
      }
      return out;
    };
    const xs = coords(2, 16);
    const ys = coords(4, 32);
    const contours = [];
    let first = 0;
    for (const last of endPts) {
      const pts = [];
      for (let i = first; i <= last; i++) pts.push({ x: xs[i], y: ys[i], on: (flags[i] & 1) === 1 });
      first = last + 1;
      // Start on an on-curve point (or the midpoint of two off-curve ones).
      let s = pts.findIndex((q) => q.on);
      if (s < 0) {
        pts.unshift({ x: (pts[0].x + pts[pts.length - 1].x) / 2, y: (pts[0].y + pts[pts.length - 1].y) / 2, on: true });
        s = 0;
      }
      const ring = [...pts.slice(s), ...pts.slice(0, s)];
      const poly = [[ring[0].x, ring[0].y]];
      let from = ring[0];
      for (let i = 1; i <= ring.length; i++) {
        const q = ring[i % ring.length];
        if (q.on) {
          poly.push([q.x, q.y]);
          from = q;
          continue;
        }
        const next = ring[(i + 1) % ring.length];
        const to = next.on ? next : { x: (q.x + next.x) / 2, y: (q.y + next.y) / 2, on: true };
        for (let k = 1; k <= 8; k++) {
          const t = k / 8;
          const a = (1 - t) ** 2, b = 2 * t * (1 - t), c = t * t;
          poly.push([a * from.x + b * q.x + c * to.x, a * from.y + b * q.y + c * to.y]);
        }
        from = to;
        if (next.on) i++;
      }
      contours.push(poly);
    }
    return { contours, yMin, yMax };
  }
  return { unitsPerEm, glyphId, advance, outline };
}

const font = loadFont(readFileSync(FONT));
const DIGIT_TOP = font.outline(font.glyphId('0'.charCodeAt(0))).yMax;

/** Edges of `label` at `size` pt, centred horizontally, digits centred vertically, in pt (y down). */
function layout(label, size) {
  const k = size / font.unitsPerEm;
  const edges = [];
  let pen = 0;
  for (const ch of label) {
    const g = font.glyphId(ch.codePointAt(0));
    if (!g) throw new Error(`Font has no glyph for "${ch}"`);
    for (const poly of font.outline(g).contours) {
      for (let i = 0; i < poly.length; i++) {
        const [ax, ay] = poly[i];
        const [bx, by] = poly[(i + 1) % poly.length];
        edges.push([(pen + ax) * k, (DIGIT_TOP / 2 - ay) * k, (pen + bx) * k, (DIGIT_TOP / 2 - by) * k]);
      }
    }
    pen += font.advance(g);
  }
  const shift = (pen * k) / 2;
  for (const e of edges) (e[0] -= shift), (e[2] -= shift);
  return { edges, width: pen * k };
}

/** Text as a shape (non-zero winding), centred on (0, cy). */
function text(label, size, cy = 0) {
  const { edges } = layout(label, size);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [ax, ay, bx, by] of edges) {
    minX = Math.min(minX, ax, bx);
    maxX = Math.max(maxX, ax, bx);
    minY = Math.min(minY, ay, by);
    maxY = Math.max(maxY, ay, by);
  }
  return (x, y0) => {
    const y = y0 - cy;
    if (x < minX || x > maxX || y < minY || y > maxY) return false;
    let wind = 0;
    for (const [ax, ay, bx, by] of edges) {
      if (ay <= y) {
        if (by > y && (bx - ax) * (y - ay) - (x - ax) * (by - ay) > 0) wind++;
      } else if (by <= y && (bx - ax) * (y - ay) - (x - ax) * (by - ay) < 0) wind--;
    }
    return wind !== 0;
  };
}
const textWidth = (label, size) => layout(label, size).width;

// ---------- rasteriser + PNG encoder ----------

/** layers: [shape, rgba], bottom to top; the topmost layer covering a sample wins. 4×4 supersampling. */
function render(widthPt, heightPt, scale, layers) {
  const w = Math.round(widthPt * scale);
  const h = Math.round(heightPt * scale);
  const rgba = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < 4; sy++) {
        for (let sx = 0; sx < 4; sx++) {
          const px = (x + (sx + 0.5) / 4) / scale - widthPt / 2;
          const py = (y + (sy + 0.5) / 4) / scale - heightPt / 2;
          let color = null;
          for (const [shape, c] of layers) if (shape(px, py)) color = c;
          if (color) {
            // premultiplied, so semi-transparent samples blend correctly
            r += color[0] * color[3]; g += color[1] * color[3]; b += color[2] * color[3]; a += color[3];
          }
        }
      }
      if (a) {
        const i = (y * w + x) * 4;
        rgba[i] = Math.round(r / a);
        rgba[i + 1] = Math.round(g / a);
        rgba[i + 2] = Math.round(b / a);
        rgba[i + 3] = Math.round(a / 16);
      }
    }
  }
  return png(w, h, rgba);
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

/**
 * Radial heat glow in the design's `live` teal (people are here now), fading
 * out towards the edge. Rendered per pixel (smooth already, no supersampling needed).
 */
const GLOW_COLOR = hex(colors.live);

function glow(sizePt, scale) {
  const n = Math.round(sizePt * scale);
  const rgba = Buffer.alloc(n * n * 4);
  const r = n / 2;
  const [cr, cg, cb] = GLOW_COLOR;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const t = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r;
      if (t >= 1) continue;
      const i = (y * n + x) * 4;
      rgba[i] = cr;
      rgba[i + 1] = cg;
      rgba[i + 2] = cb;
      rgba[i + 3] = Math.round(190 * (1 - t) ** 1.5);
    }
  }
  return png(n, n, rgba);
}

// ---------- the markers ----------

let count = 0;
const requires = {};
const written = new Set();
function emit(name, draw) {
  for (const scale of [1, 2, 3]) {
    const file = `${name}${scale === 1 ? '' : `@${scale}x`}.png`;
    // Overwrite in place (never delete first): a running Expo dev server would
    // otherwise briefly fail to resolve the images.
    writeFileSync(new URL(file, OUT), draw(scale));
    written.add(file);
    count++;
  }
  requires[name] = `require('@/assets/map/${name}.png')`;
}
const write = (name, widthPt, heightPt, layers) => emit(name, (scale) => render(widthPt, heightPt, scale, layers));

const WHITE = rgb(colors.card);
const RING = rgb(colors.outline);
const INK = rgb(colors.text);
const MUTED = rgb(colors.muted);
const SHADOW = rgb(colors.floatShadow);

// Quiet spots. Zoomed in, the design's empty pin: 40 pt, white, 4 pt ring, "0"
// (same size and font as SpotPin's empty pin, so selecting one doesn't jump).
// Your communities get an ink ring instead of the lavender one.
const PIN_SIZE = 40;
const PIN_RING = 4;
const PIN_TEXT = Math.ceil(PIN_SIZE * 0.4);
write('dot', 14, 14, [[circle(7), RING], [circle(4.5), WHITE]]);
write('joined-dot', 18, 18, [[circle(9), INK], [circle(6), WHITE]]);
write('pin', PIN_SIZE, PIN_SIZE, [[circle(PIN_SIZE / 2), RING], [circle(PIN_SIZE / 2 - PIN_RING), WHITE], [text('0', PIN_TEXT), MUTED]]);
write('joined-pin', PIN_SIZE, PIN_SIZE, [[circle(PIN_SIZE / 2), INK], [circle(PIN_SIZE / 2 - PIN_RING), WHITE], [text('0', PIN_TEXT), INK]]);

// Clusters: white bubbles like the quiet pins, with a chunky shadow so they read as
// a stack of spots. Round for 2…9, pills from 10+; a little bigger for more spots.
// The image has the same room above as the shadow below, so its centre is the bubble's.
const GROUP_HEIGHT = { '10+': 36, '25+': 36, '50+': 38, '100+': 40, '250+': 40 };
const GROUP_RING = 3;
const GROUP_DEPTH = 3;
const GROUP_PAD_X = 11;
const fileLabel = (l) => l.replace('+', 'plus');
for (const label of GROUP_LABELS) {
  const h = GROUP_HEIGHT[label] ?? 34;
  const size = Math.round(h * 0.44);
  const w = Math.max(h, Math.ceil(textWidth(label, size) + 2 * GROUP_PAD_X));
  write(`group-${fileLabel(label)}`, w + 2, h + 2 * GROUP_DEPTH + 2, [
    [pill(w, h, GROUP_DEPTH), SHADOW],
    [pill(w, h), RING],
    [pill(w - 2 * GROUP_RING, h - 2 * GROUP_RING), WHITE],
    [text(label, size), INK],
  ]);
}

// Heat glows under live spots: 88 pt for one person, +24 pt per extra person, up to six.
for (let people = 1; people <= 6; people++) emit(`glow-${people}`, (scale) => glow(64 + 24 * people, scale));

// ---------- the TypeScript lookup table ----------

writeFileSync(
  TS_OUT,
  `// GENERATED by scripts/make-map-dots.mjs (npm run make-map-dots). Do not edit by hand.
import type { ImageRequireSource } from 'react-native';

/** A quiet spot, zoomed out: small white dot. */
export const DOT: ImageRequireSource = ${requires.dot};

/** Your community, zoomed out. */
export const JOINED_DOT: ImageRequireSource = ${requires['joined-dot']};

/** A quiet spot, zoomed in close: the design's white "0" pin, easier to tap. */
export const PIN: ImageRequireSource = ${requires.pin};

/** Your community, zoomed in. */
export const JOINED_PIN: ImageRequireSource = ${requires['joined-pin']};

/** Heat glow under a live spot, by number of people there (index 0 = 1 person, 5 = 6+). */
export const GLOW: ImageRequireSource[] = [
${[1, 2, 3, 4, 5, 6].map((n) => `  ${requires[`glow-${n}`]},`).join('\n')}
];

/** Cluster bubbles, in the order of GROUP_LABELS (features/courts/clusters.ts). */
export const GROUP: ImageRequireSource[] = [
${GROUP_LABELS.map((l) => `  ${requires[`group-${fileLabel(l)}`]},`).join('\n')}
];
`,
);

// Remove images that are no longer generated, last.
for (const f of readdirSync(OUT)) if (f.endsWith('.png') && !written.has(f)) rmSync(new URL(f, OUT));

console.log(`Wrote ${count} images to assets/map/ and src/components/map-images.ts`);
