import { distanceMeters, type Court } from '@/features/courts/osm';
import { districtOfCourt } from '@/features/districts/districts';
import { dateFormat, numberFormat, sportLabel, sportUnits, sportUnitsUnknown, t } from '@/features/i18n';

/**
 * Title for places that show the district right next to it (the map sheet's
 * details line, map search rows, the web list). Everywhere else use `spotName`.
 */
export function courtTitle(court: Court): string {
  return court.name ?? sportLabel(court.sport);
}

/**
 * A spot's name on its own, in lists and sentences. Most OSM courts have no
 * name, and "Table tennis" alone doesn't say where, so those become
 * "Table tennis in Altstadt".
 */
export function spotName(court: Court): string {
  return court.name ?? t('court.sportIn', { sport: sportLabel(court.sport), district: districtOfCourt(court).short });
}

export function courtDetails(court: Court, from?: { lat: number; lon: number } | null): string {
  const parts = [amountLabel(court)];
  if (court.lit) parts.push(t('court.floodlit'));
  if (from) parts.push(formatDistance(distanceMeters(from.lat, from.lon, court.lat, court.lon)));
  return parts.join(', ');
}

/** "3 tables", or for a playground that only says it has table tennis: "tables (number unknown)". */
export function amountLabel(court: Court): string {
  if (!court.countKnown) return sportUnitsUnknown(court.sport);
  return sportUnits(court.sport, court.count);
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return t('distance.m', { m: Math.round(meters / 10) * 10 });
  return t('distance.km', { km: numberFormat({ minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(meters / 1000) });
}

export function formatTime(ms: number): string {
  return dateFormat({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ms);
}

/** "Today 18:00", "Tomorrow 09:30", "Saturday 14:00" */
export function formatWhen(ms: number): string {
  const d = new Date(ms);
  const today = new Date();
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((startOf(d) - startOf(today)) / 86400000);
  const time = formatTime(ms);
  if (days === 0) return t('when.today', { time });
  if (days === 1) return t('when.tomorrow', { time });
  return t('when.weekday', { day: dateFormat({ weekday: 'long' }).format(d), time });
}

/** For things that happened: "Today 18:00", "Yesterday 18:00", "3 days ago". */
export function formatPast(ms: number): string {
  const d = new Date(ms);
  const today = new Date();
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((startOf(today) - startOf(d)) / 86400000);
  if (days <= 0) return t('when.today', { time: formatTime(ms) });
  if (days === 1) return t('when.yesterday', { time: formatTime(ms) });
  return t('when.daysAgo', { count: days });
}
