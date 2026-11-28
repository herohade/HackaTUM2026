// What the votes (and the map data) say about a court's access, as the spot page shows it: a pill and the
// "Who can play" answer under Court info.
import { ACCESS_OPTIONS, type Access } from '@/features/community/facts';

export type Fact = { text: string; tone: 'good' | 'bad' | 'neutral' };

export const ACCESS_FACT: Record<Access, Fact> = {
  public: { text: 'Public', tone: 'good' },
  restricted: { text: 'Open at certain times', tone: 'neutral' },
  private: { text: 'Private', tone: 'bad' },
};

/** The vote leader as an `Access`, or undefined when nobody (and OSM) knows. */
export function accessOf(value: string | undefined): Access | undefined {
  return ACCESS_OPTIONS.find((o) => o.value === value)?.value;
}
