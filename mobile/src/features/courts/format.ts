import { distanceMeters, type Court } from '@/features/courts/osm';
import { SPORTS } from '@/features/courts/sports';
import { districtOfCourt } from '@/features/districts/districts';

/**
 * Title for places that show the district right next to it (the map sheet's
 * details line, map search rows, the web list). Everywhere else use `spotName`.
 */
export function courtTitle(court: Court): string {
  return court.name ?? SPORTS[court.sport].label;
}

/**
 * A spot's name on its own, in lists and sentences. Most OSM courts have no
 * name, and "Table tennis" alone doesn't say where, so those become
 * "Table tennis in Altstadt".
 */
export function spotName(court: Court): string {
  return court.name ?? `${SPORTS[court.sport].label} in ${districtOfCourt(court).short}`;
}

export function courtDetails(court: Court, from?: { lat: number; lon: number } | null): string {
  const parts = [amountLabel(court)];
  if (court.lit) parts.push('floodlit');
  if (from) parts.push(formatDistance(distanceMeters(from.lat, from.lon, court.lat, court.lon)));
  return parts.join(', ');
}

/** "3 tables", or for a playground that only says it has table tennis: "tables (number unknown)". */
export function amountLabel(court: Court): string {
  const [one, many] = SPORTS[court.sport].unit;
  if (!court.countKnown) return `${many} (number unknown)`;
  return `${court.count} ${court.count === 1 ? one : many}`;
}

export function formatDistance(meters: number): string {
  return meters < 1000 ? `${Math.round(meters / 10) * 10} m away` : `${(meters / 1000).toFixed(1)} km away`;
}

const time = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' });
const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'long' });

export function formatTime(ms: number): string {
  return time.format(ms);
}

/** "Today 18:00", "Tomorrow 09:30", "Saturday 14:00" */
export function formatWhen(ms: number): string {
  const d = new Date(ms);
  const today = new Date();
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((startOf(d) - startOf(today)) / 86400000);
  const day = days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : weekday.format(d);
  return `${day} ${formatTime(ms)}`;
}

/** For things that happened: "Today 18:00", "Yesterday 18:00", "3 days ago". */
export function formatPast(ms: number): string {
  const d = new Date(ms);
  const today = new Date();
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((startOf(today) - startOf(d)) / 86400000);
  if (days <= 0) return `Today ${formatTime(ms)}`;
  if (days === 1) return `Yesterday ${formatTime(ms)}`;
  return `${days} days ago`;
}

