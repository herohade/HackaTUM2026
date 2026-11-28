/**
 * Munich's 25 city districts (Stadtbezirke), the teams of the game. Pure.
 *
 * A court's district is the district whose centre is nearest. The centres are
 * hand-placed approximations, so courts close to a border can land in the
 * neighbouring district, and courts just outside the city land in the nearest
 * district. Good enough for team colours; replace with a point-in-polygon test
 * against the city's official boundaries (opendata.muenchen.de, "Stadtbezirke")
 * if it ever matters.
 */
import { distanceMeters } from '@/features/courts/osm';

export const DISTRICTS = [
  { id: 1, name: 'Altstadt-Lehel', short: 'Altstadt', lat: 48.139, lon: 11.582 },
  { id: 2, name: 'Ludwigsvorstadt-Isarvorstadt', short: 'Isarvorstadt', lat: 48.128, lon: 11.563 },
  { id: 3, name: 'Maxvorstadt', short: 'Maxvorstadt', lat: 48.15, lon: 11.566 },
  { id: 4, name: 'Schwabing-West', short: 'Schwabing-West', lat: 48.164, lon: 11.57 },
  { id: 5, name: 'Au-Haidhausen', short: 'Haidhausen', lat: 48.127, lon: 11.594 },
  { id: 6, name: 'Sendling', short: 'Sendling', lat: 48.118, lon: 11.546 },
  { id: 7, name: 'Sendling-Westpark', short: 'Westpark', lat: 48.12, lon: 11.519 },
  { id: 8, name: 'Schwanthalerhöhe', short: 'Westend', lat: 48.134, lon: 11.539 },
  { id: 9, name: 'Neuhausen-Nymphenburg', short: 'Neuhausen', lat: 48.157, lon: 11.528 },
  { id: 10, name: 'Moosach', short: 'Moosach', lat: 48.18, lon: 11.508 },
  { id: 11, name: 'Milbertshofen-Am Hart', short: 'Milbertshofen', lat: 48.19, lon: 11.57 },
  { id: 12, name: 'Schwabing-Freimann', short: 'Freimann', lat: 48.177, lon: 11.6 },
  { id: 13, name: 'Bogenhausen', short: 'Bogenhausen', lat: 48.152, lon: 11.621 },
  { id: 14, name: 'Berg am Laim', short: 'Berg am Laim', lat: 48.125, lon: 11.632 },
  { id: 15, name: 'Trudering-Riem', short: 'Trudering', lat: 48.125, lon: 11.68 },
  { id: 16, name: 'Ramersdorf-Perlach', short: 'Perlach', lat: 48.1, lon: 11.64 },
  { id: 17, name: 'Obergiesing-Fasangarten', short: 'Giesing', lat: 48.107, lon: 11.59 },
  { id: 18, name: 'Untergiesing-Harlaching', short: 'Harlaching', lat: 48.095, lon: 11.568 },
  { id: 19, name: 'Thalkirchen-Obersendling-Forstenried-Fürstenried-Solln', short: 'Thalkirchen', lat: 48.083, lon: 11.523 },
  { id: 20, name: 'Hadern', short: 'Hadern', lat: 48.113, lon: 11.482 },
  { id: 21, name: 'Pasing-Obermenzing', short: 'Pasing', lat: 48.155, lon: 11.455 },
  { id: 22, name: 'Aubing-Lochhausen-Langwied', short: 'Aubing', lat: 48.158, lon: 11.4 },
  { id: 23, name: 'Allach-Untermenzing', short: 'Allach', lat: 48.188, lon: 11.465 },
  { id: 24, name: 'Feldmoching-Hasenbergl', short: 'Hasenbergl', lat: 48.212, lon: 11.54 },
  { id: 25, name: 'Laim', short: 'Laim', lat: 48.136, lon: 11.501 },
] as const;

export type District = (typeof DISTRICTS)[number];
export type DistrictId = District['id'];

/** Alphabetical, for pickers. */
export const DISTRICTS_BY_NAME: readonly District[] = [...DISTRICTS].sort((a, b) => a.short.localeCompare(b.short, 'de'));

export function districtById(id: DistrictId): District {
  // Ids are a closed union, so the lookup always succeeds.
  return DISTRICTS[id - 1];
}

export function isDistrictId(value: number): value is DistrictId {
  return Number.isInteger(value) && value >= 1 && value <= DISTRICTS.length;
}

const courtDistricts = new WeakMap<object, District>();

/** The district a court lies in (nearest centre), cached per court object. */
export function districtOfCourt(court: { lat: number; lon: number }): District {
  let d = courtDistricts.get(court);
  if (!d) courtDistricts.set(court, (d = districtAt(court.lat, court.lon)));
  return d;
}

/** The district whose centre is nearest to the point. */
export function districtAt(lat: number, lon: number): District {
  let best: District = DISTRICTS[0];
  let bestDistance = Infinity;
  for (const d of DISTRICTS) {
    const m = distanceMeters(lat, lon, d.lat, d.lon);
    if (m < bestDistance) {
      best = d;
      bestDistance = m;
    }
  }
  return best;
}
