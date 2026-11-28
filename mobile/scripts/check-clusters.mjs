#!/usr/bin/env node
// Checks the map's cluster helpers against real supercluster output on the
// bundled court data. Usage (from mobile/): npm run check-clusters
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Supercluster from 'supercluster';

import { GROUP_LABELS, groupIndex, topSport } from '../src/features/courts/clusters.ts';
import { SPORTS } from '../src/features/courts/sports.ts';

const courts = JSON.parse(readFileSync(new URL('../src/data/courts-snapshot.json', import.meta.url), 'utf8'));
// Same options as src/components/court-map.tsx
const sc = new Supercluster({
  radius: 48,
  extent: 256,
  maxZoom: 15,
  map: (p) => ({ [p.sport]: 1 }),
  reduce: (acc, p) => {
    for (const [sport, n] of Object.entries(p)) acc[sport] = (acc[sport] ?? 0) + n;
  },
});
sc.load(courts.map((c) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [c.lon, c.lat] }, properties: { id: c.id, sport: c.sport } })));

let clusters = 0;
for (let zoom = 8; zoom <= 16; zoom++) {
  for (const f of sc.getClusters([-180, -85, 180, 85], zoom)) {
    if (!f.properties.cluster) continue;
    clusters++;
    const sport = topSport(f.properties);
    assert.ok(sport in SPORTS, `zoom ${zoom}: topSport gave "${sport}"`);
    const counts = Object.keys(SPORTS).map((s) => f.properties[s] ?? 0);
    assert.equal(f.properties[sport], Math.max(...counts), 'picks the most common sport');
    assert.equal(counts.reduce((a, b) => a + b, 0), f.properties.point_count, 'sport counts add up');
    const i = groupIndex(f.properties.point_count);
    assert.ok(i >= 0 && i < GROUP_LABELS.length, `groupIndex(${f.properties.point_count}) = ${i}`);
  }
}
assert.deepEqual([2, 9, 10, 24, 25, 49, 50, 99, 100, 249, 250, 9999].map((n) => GROUP_LABELS[groupIndex(n)]),
  ['2', '9', '10+', '10+', '25+', '25+', '50+', '50+', '100+', '100+', '250+', '250+']);
console.log(`OK: ${clusters} clusters across zoom 8–16 all map to a real sport and a bubble image.`);
