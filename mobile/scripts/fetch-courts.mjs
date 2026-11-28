#!/usr/bin/env node
// Regenerates the bundled court snapshot from OpenStreetMap (Overpass API).
// The app fetches live data at runtime and falls back to this snapshot when
// Overpass is slow or down, so the demo always has courts.
//
// Usage (from mobile/):  npm run fetch-courts
import { writeFile } from 'node:fs/promises';
import { buildOverpassQuery, courtsFromOverpass, OVERPASS_URLS } from '../src/features/courts/osm.ts';

let json;
for (const url of OVERPASS_URLS) {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'munich-sports-app/0.1' },
      body: new URLSearchParams({ data: buildOverpassQuery() }),
      signal: AbortSignal.timeout(90_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    json = await res.json();
    break;
  } catch (e) {
    console.warn(`${url} failed (${e.message}), trying next…`);
  }
}
if (!json) throw new Error('All Overpass servers failed. Try again in a minute.');

const courts = courtsFromOverpass(json);
const out = new URL('../src/data/courts-snapshot.json', import.meta.url);
await writeFile(out, JSON.stringify(courts) + '\n');
console.log(`Wrote ${courts.length} courts to src/data/courts-snapshot.json`);
