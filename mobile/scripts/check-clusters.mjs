#!/usr/bin/env node
// Checks the map's cluster helpers against real supercluster output on the
// bundled court data. Usage (from mobile/): npm run check-clusters
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Supercluster from 'supercluster';

import { fitZoom, GROUP_LABELS, groupIndex, topSport } from '../src/features/courts/clusters.ts';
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

// Tapping a cluster (same rule as court-map.tsx `expand`): zoom to fit its courts,
// but at least to where it splits. Check it always splits, and that the zoom step
// depends on the cluster's size instead of being a fixed +1.
const W = 412, H = 800;
const steps = { small: [], big: [] };
for (const zoom of [10, 11, 12, 13]) {
  for (const f of sc.getClusters([-180, -85, 180, 85], zoom)) {
    if (!f.properties.cluster) continue;
    const id = f.properties.cluster_id;
    const leaves = sc.getLeaves(id, Infinity).map((l) => l.geometry.coordinates);
    const target = Math.min(Math.max(fitZoom(leaves, W, H).zoom, sc.getClusterExpansionZoom(id)), 17);
    assert.ok(target > zoom, `cluster ${id} at zoom ${zoom} must zoom in (target ${target})`);
    // After the zoom, its courts are no longer one single cluster.
    const after = sc.getClusters([-180, -85, 180, 85], Math.floor(target));
    const ids = new Set(leaves.map((c) => c.join()));
    const containing = after.filter((g) =>
      g.properties.cluster
        ? sc.getLeaves(g.properties.cluster_id, Infinity).some((l) => ids.has(l.geometry.coordinates.join()))
        : ids.has(g.geometry.coordinates.join()),
    );
    assert.ok(containing.length > 1 || target >= 16, `cluster ${id} (zoom ${zoom}) splits after tapping`);
    (f.properties.point_count >= 25 ? steps.big : steps.small).push(target - zoom);
  }
}
const avg = (a) => (a.reduce((s, x) => s + x, 0) / a.length).toFixed(1);
const range = (a) => `${Math.min(...a).toFixed(1)}–${Math.max(...a).toFixed(1)}`;
console.log(`OK: every tapped cluster splits. Zoom step: big clusters (25+) avg ${avg(steps.big)} (${range(steps.big)}), small ones avg ${avg(steps.small)} (${range(steps.small)}).`);
