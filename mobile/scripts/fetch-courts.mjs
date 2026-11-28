#!/usr/bin/env node
// Regenerates the bundled court data:
//   src/data/city-courts.json     table-tennis playgrounds from the City of Munich (dl-de/by-2-0)
//   src/data/courts-snapshot.json OpenStreetMap + the city points, grouped into courts
// The app fetches live OSM data at runtime, merges the same city points with the
// same function, and falls back to the snapshot when Overpass is slow or down.
//
// Usage (from mobile/):  npm run fetch-courts
import { writeFile } from 'node:fs/promises';

import {
  buildCourts,
  buildOverpassQuery,
  MUNICH_BBOX,
  overpassFailure,
  OVERPASS_URLS,
} from '../src/features/courts/osm.ts';
import { fetchCityTableTennis } from './city-playgrounds.mjs';

async function fetchOverpass() {
  for (const url of OVERPASS_URLS) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'munich-sports-app/0.1' },
        body: new URLSearchParams({ data: buildOverpassQuery() }),
        signal: AbortSignal.timeout(120_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const failure = overpassFailure(json);
      if (failure) throw new Error(`incomplete answer: ${failure}`);
      console.log(`OSM data as of ${json.osm3s?.timestamp_osm_base ?? 'unknown'} from ${url}`);
      return json;
    } catch (e) {
      console.warn(`${url} failed (${e.message}), trying next…`);
    }
  }
  throw new Error('All Overpass servers failed. Try again in a minute.');
}

// Fetch both before writing either, so the two files always match.
const osm = await fetchOverpass();
const city = await fetchCityTableTennis(MUNICH_BBOX);
console.log(`City playground list last updated ${city.lastModified ?? 'unknown'}: ${city.points.length} with table tennis`);

const courts = buildCourts(osm, city.points);

await writeFile(new URL('../src/data/city-courts.json', import.meta.url), JSON.stringify(city.points) + '\n');
await writeFile(new URL('../src/data/courts-snapshot.json', import.meta.url), JSON.stringify(courts) + '\n');

const tt = courts.filter((c) => c.sport === 'table_tennis');
const counted = tt.filter((c) => c.countKnown);
const uncounted = tt.filter((c) => !c.countKnown);
console.log(`Wrote ${courts.length} courts to src/data/courts-snapshot.json`);
console.log(
  `Table tennis: ${tt.length} spots: ${counted.length} with ${counted.reduce((n, c) => n + c.count, 0)} counted tables, ` +
    `${uncounted.length} playgrounds with an unknown number (${uncounted.filter((c) => c.source === 'city').length} only in the city list)`,
);
