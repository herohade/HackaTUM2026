/**
 * The in-app notifications feed. Pure types and helpers; items live in
 * notifications/store.ts. OS notifications (banners) are separate: notify.ts.
 */
import type { QuestId } from '@/features/coins/quests';
import type { User } from '@/features/community/types';
import type { DistrictId } from '@/features/districts/districts';
import { startOfDay } from '@/features/time/week';

export type FeedPayload =
  /** Someone at your court wants a game. Accept / Not now. */
  | { kind: 'match-request'; requestId: string }
  /** A member of one of your courts just checked in there. */
  | { kind: 'check-in'; courtId: string; who: User }
  /** Your home spot's open hour starts soon. TODO(backend): sent by a scheduled job. */
  | { kind: 'open-hour'; courtId: string; startsAt: number }
  | { kind: 'quest-done'; questId: QuestId; coins: number }
  /** Your opponent confirmed the same score. */
  | { kind: 'result-confirmed'; gameId: string }
  /** Your opponent entered a different score. */
  | { kind: 'result-disputed'; gameId: string }
  /** Another district took a court this week. TODO(backend): weekly job. */
  | { kind: 'spot-taken'; courtId: string; to: DistrictId; from?: DistrictId }
  /** The AI weekly recap is ready. TODO(backend): weekly job. */
  | { kind: 'weekly-recap'; weekStart: number };

export type FeedKind = FeedPayload['kind'];

export type FeedItem = FeedPayload & { id: string; at: number; read: boolean };

export function unreadCount(items: FeedItem[]): number {
  return items.reduce((n, i) => (i.read ? n : n + 1), 0);
}

/** Newest first, split into "Today" and "Earlier" like the design. */
export function groupFeed(items: FeedItem[], now: number): { today: FeedItem[]; earlier: FeedItem[] } {
  const midnight = startOfDay(now);
  const sorted = [...items].sort((a, b) => b.at - a.at);
  return { today: sorted.filter((i) => i.at >= midnight), earlier: sorted.filter((i) => i.at < midnight) };
}
