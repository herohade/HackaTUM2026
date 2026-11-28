import { distanceMeters, type Court } from '@/features/courts/osm';
import { SPORTS } from '@/features/courts/sports';

export function courtTitle(court: Court): string {
  return court.name ?? SPORTS[court.sport].label;
}

export function courtDetails(court: Court, from?: { lat: number; lon: number } | null): string {
  const [one, many] = SPORTS[court.sport].unit;
  const parts = [`${court.count} ${court.count === 1 ? one : many}`];
  if (court.lit) parts.push('floodlit');
  if (from) parts.push(formatDistance(distanceMeters(from.lat, from.lon, court.lat, court.lon)));
  return parts.join(', ');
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

