import type { Sport } from '@/features/courts/osm';

export type User = { id: string; name: string };

/** "I'm at this court right now", expires automatically. */
export type CheckIn = {
  id: string;
  courtId: string;
  user: User;
  createdAt: number;
  until: number;
};

export type Level = 'casual' | 'intermediate' | 'competitive';

export type Match = {
  id: string;
  courtId: string;
  sport: Sport;
  title: string;
  startsAt: number;
  /** Total players wanted, including the host. */
  spots: number;
  level: Level;
  note?: string;
  host: User;
  players: User[];
};

export type NewMatch = Pick<Match, 'courtId' | 'sport' | 'title' | 'startsAt' | 'spots' | 'level' | 'note'>;

/** Things about a court the community votes on, because OSM rarely knows them. */
export type Topic = 'access' | 'hours';

/** One person's current answer to one topic at one court. */
export type Vote = {
  courtId: string;
  topic: Topic;
  /** For access: 'public' | 'restricted' | 'private'. For hours: an hours key, see facts.ts. */
  value: string;
  userId: string;
};
