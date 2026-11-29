/**
 * The photo OpenStreetMap links for a court (rare). Wikimedia Commons files
 * come with author and licence, which we must show (CC BY-SA etc.).
 */
import { useQuery } from '@tanstack/react-query';

import type { Court } from '@/features/courts/osm';
import { t } from '@/features/i18n';

/** Wikimedia asks apps to identify themselves on API and image requests. */
export const WIKIMEDIA_HEADERS = {
  'User-Agent': 'munich-sports-app/0.1 (HackaTUM 2026)',
  'Api-User-Agent': 'munich-sports-app/0.1 (HackaTUM 2026)',
};

export type OsmPhoto = {
  uri: string;
  /** Page to open for details and the full licence. */
  source: string;
  /** e.g. "Photo: Carsten Hagemann, CC BY-SA 4.0, Wikimedia Commons" */
  credit: string;
};

const stripHtml = (html: string | undefined) => html?.replace(/<[^>]*>/g, '').trim() || undefined;

async function fetchCommons(file: string): Promise<OsmPhoto | null> {
  const params = {
    action: 'query',
    titles: file,
    prop: 'imageinfo',
    iiprop: 'url|extmetadata',
    iiurlwidth: '960',
    format: 'json',
    origin: '*',
  };
  const qs = Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
  // Browsers forbid User-Agent headers (and `origin=*` makes the API CORS-friendly there).
  const headers = process.env.EXPO_OS === 'web' ? undefined : WIKIMEDIA_HEADERS;
  const res = await fetch(`https://commons.wikimedia.org/w/api.php?${qs}`, { headers });
  if (!res.ok) throw new Error(`Commons ${res.status}`);
  const json = await res.json();
  const page = Object.values(json?.query?.pages ?? {})[0] as { imageinfo?: Record<string, any>[] } | undefined;
  const info = page?.imageinfo?.[0];
  if (!info) return null;
  const author = stripHtml(info.extmetadata?.Artist?.value);
  const license = stripHtml(info.extmetadata?.LicenseShortName?.value);
  return {
    uri: info.thumburl ?? info.url,
    source: info.descriptionurl,
    credit: [t('photos.by', { author: author ?? t('photos.unknownAuthor') }), license, 'Wikimedia Commons'].filter(Boolean).join(', '),
  };
}

export function useOsmPhoto(court: Court) {
  return useQuery({
    queryKey: ['osm-photo', court.commons ?? court.image ?? null],
    enabled: !!(court.commons || court.image),
    staleTime: Infinity,
    queryFn: async (): Promise<OsmPhoto | null> => {
      if (court.commons) return fetchCommons(court.commons);
      if (court.image) return { uri: court.image, source: court.image, credit: t('photos.linkedInOsm') };
      return null;
    },
  });
}
