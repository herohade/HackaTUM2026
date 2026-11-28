import type { Sport } from '@/features/courts/osm';

export type User = { id: string; name: string };

/** "I'm at this court right now", expires automatically. */
export type CheckIn = {
  id: string;
  courtId: string;
  user: User;
  createdAt: number;
  until: number;
  /** The phone's location was at the court. Only verified check-ins score. */
  verified: boolean;
};

/** Joining a court's community: you get notified when someone checks in there. */
export type Membership = { courtId: string; userId: string; joinedAt: number };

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

/** A photo a member took of their court. */
export type CourtPhoto = {
  id: string;
  courtId: string;
  user: User;
  createdAt: number;
  /** Server URL, or a local file in demo mode. */
  uri: string;
};
