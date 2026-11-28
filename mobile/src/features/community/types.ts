import type { Sport } from '@/features/courts/osm';
import type { DistrictId } from '@/features/districts/districts';

/**
 * A player as other people see them. `district` is their team; it is missing
 * for people who only browse without an account, and they score for no team.
 */
export type User = { id: string; name: string; district?: DistrictId };

/** "I'm at this court right now", expires automatically. */
export type CheckIn = {
  id: string;
  courtId: string;
  user: User;
  createdAt: number;
  until: number;
  /** The phone's location was at the court. Only verified check-ins score. */
  verified: boolean;
  /**
   * "Show me at a spot" was off: it still scores, but other players don't see
   * you there and nobody is sent your way. TODO(backend): the server must not
   * list hidden check-ins to anyone else.
   */
  hidden?: boolean;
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
