// Table-tennis spots from the City of Munich's open playground list
// ("Öffentliche Spielplätze München", Baureferat, dl-de/by-2-0).
//
// The city says which playgrounds have table tennis, but not how many tables,
// and its coordinate is the playground's address point, not the table. Used at
// build time only: opendata.muenchen.de sends no CORS headers, so the web app
// could not fetch it at runtime anyway.

const PACKAGE_URL =
  'https://opendata.muenchen.de/api/3/action/package_show?id=oeffentliche-spielplaetze-muenchen';
const ALLOWED_HOST = 'opendata.muenchen.de';
const TIMEOUT_MS = 60_000;

/** Downloads the current CSV (its URL changes with every upload) and returns CourtPoints in the bbox. */
export async function fetchCityTableTennis(bbox) {
  const pkg = await getJson(PACKAGE_URL);
  const csv = pkg.result.resources.find((r) => String(r.format).toUpperCase() === 'CSV');
  if (!csv) throw new Error(`No CSV resource in ${PACKAGE_URL}`);
  // The URL comes from the API response, so only follow it to the city's own host.
  const url = new URL(csv.url);
  if (url.protocol !== 'https:' || url.hostname !== ALLOWED_HOST) {
    throw new Error(`Refusing to download playground CSV from unexpected URL ${url.href}`);
  }
  const res = await fetch(url, { headers: { 'User-Agent': 'munich-sports-app/0.1' }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`${url.href}: HTTP ${res.status}`);
  return {
    points: cityTableTennisFromCsv(await res.text(), bbox),
    lastModified: csv.last_modified ?? null,
  };
}

/** CSV text → CourtPoint[] (sport table_tennis, tables unknown), one per playground, inside the bbox. */
export function cityTableTennisFromCsv(text, bbox) {
  const [header, ...rows] = parseCsv(text);
  const col = (name) => {
    const i = header.indexOf(name);
    if (i === -1) throw new Error(`Playground CSV has no column "${name}"; the city changed the format`);
    return i;
  };
  const ID = col('ADDRESS.ID');
  const NAME = col('ADDRESS.Bezeichnung');
  const LAT = col('ADDRESS.Lat');
  const LON = col('ADDRESS.Lon');
  const OFFERS = col('Besondere Angebote');
  const OTHER = col('Sonstige Angebote');
  const [south, west, north, east] = bbox;

  const seen = new Set();
  const points = [];
  for (const row of rows) {
    const id = row[ID]?.trim();
    // A playground with two services appears twice under the same address id.
    if (!id || seen.has(id)) continue;
    if (!hasTableTennis(row[OFFERS], row[OTHER])) continue;
    const lat = Number(row[LAT]);
    const lon = Number(row[LON]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    if (lat < south || lat > north || lon < west || lon > east) continue;
    seen.add(id);
    points.push({
      ref: `city-${id}`,
      source: 'city',
      sport: 'table_tennis',
      lat: Math.round(lat * 1e6) / 1e6,
      lon: Math.round(lon * 1e6) / 1e6,
      tables: null,
      ...(row[NAME]?.trim() ? { name: row[NAME].trim() } : {}),
    });
  }
  return points;
}

function hasTableTennis(offers = '', other = '') {
  const listed = offers.split(/\r?\n/).some((o) => o.trim() === 'Tischtennis');
  return listed || /tischtennis/i.test(other);
}

/** RFC 4180: quoted fields may hold commas, doubled quotes and newlines. */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.length > 1 || r[0] !== '');
}

async function getJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'munich-sports-app/0.1' }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const json = await res.json();
  if (!json.success) throw new Error(`${url}: CKAN returned success=false`);
  return json;
}
