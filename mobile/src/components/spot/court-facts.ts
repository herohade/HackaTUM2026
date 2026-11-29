// What the votes (and the map data) say about a court's access, as the spot page shows it: a pill and the
// "Who can play" answer under Court info.
import { ACCESS_OPTIONS, type Access } from '@/features/community/facts';
import { t, type Key } from '@/features/i18n';

export type Fact = { text: string; tone: 'good' | 'bad' | 'neutral' };

function fact(key: Key, tone: Fact['tone']): Fact {
  return {
    get text() {
      return t(key);
    },
    tone,
  };
}

export const ACCESS_FACT: Record<Access, Fact> = {
  public: fact('access.public', 'good'),
  restricted: fact('access.certainTimes', 'neutral'),
  private: fact('access.private', 'bad'),
};

/** The vote leader as an `Access`, or undefined when nobody (and OSM) knows. */
export function accessOf(value: string | undefined): Access | undefined {
  return ACCESS_OPTIONS.find((o) => o.value === value)?.value;
}
