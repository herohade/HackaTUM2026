/**
 * Home spot community state: the spot wall (a host's pinned note, posts and
 * repair reports), greetings for newcomers, spot badges and which one you
 * wear, and which goal celebrations you've seen.
 *
 * TODO(backend): in memory on this phone like every store (see
 * store/create-store.ts). The server should keep the wall per spot, send
 * confirmed repair reports to the city, and grant the badge to every regular
 * when the goal is reached.
 */
import { useMemo } from 'react';

import type { User } from '@/features/community/types';
import { createStore, uid, useStore } from '@/features/store/create-store';
import { DAY, HOUR } from '@/features/time/week';

export type WallPost = {
  id: string;
  courtId: string;
  author: User;
  text: string;
  at: number;
  kind: 'note' | 'repair';
  /** A host's pinned note: at most one per spot, shown first. */
  pinned?: boolean;
  /** Repair reports: waiting for a host, confirmed (goes to the city) or dismissed. */
  status?: 'open' | 'confirmed' | 'dismissed';
};

/** A spot badge earned by reaching a weekly goal. Cosmetic; every regular gets it. */
export type SpotBadge = { courtId: string; week: number };

type State = {
  posts: WallPost[];
  /** `${courtId}:${userId}` of newcomers a host said Servus to. */
  greeted: string[];
  badges: SpotBadge[];
  /** The badge you show, by court id. */
  worn?: string;
  /** `${courtId}:${week}` goal celebrations already shown. */
  celebrated: string[];
  /** Courts whose demo wall was filled. */
  demoSeeded: string[];
};

const store = createStore<State>({ posts: [], greeted: [], badges: [], celebrated: [], demoSeeded: [] });

export const NOTE_MAX = 200;

// ---------- wall ----------

/** Pins a host's note; it replaces the previous pinned note. */
export function pinNote(courtId: string, author: User, text: string) {
  const clean = text.trim().slice(0, NOTE_MAX);
  if (!clean) return;
  const posts = store.get().posts.map((p) => (p.courtId === courtId && p.pinned ? { ...p, pinned: false } : p));
  store.set({ posts: [{ id: uid(), courtId, author, text: clean, at: Date.now(), kind: 'note', pinned: true }, ...posts] });
}

export function unpinNote(postId: string) {
  store.set({ posts: store.get().posts.map((p) => (p.id === postId ? { ...p, pinned: false } : p)) });
}

/** Anyone can post on the wall (e.g. sharing the weekly recap). */
export function postNote(courtId: string, author: User, text: string) {
  const clean = text.trim().slice(0, NOTE_MAX);
  if (!clean) return;
  store.set({ posts: [{ id: uid(), courtId, author, text: clean, at: Date.now(), kind: 'note' }, ...store.get().posts] });
}

/** "Report a problem": waits on the wall until a host checks it. */
export function reportProblem(courtId: string, author: User, text: string) {
  const clean = text.trim().slice(0, NOTE_MAX);
  if (!clean) return;
  store.set({
    posts: [{ id: uid(), courtId, author, text: clean, at: Date.now(), kind: 'repair', status: 'open' }, ...store.get().posts],
  });
}

/** A host checks a repair report. TODO(backend): confirmed reports go to the city. */
export function reviewReport(postId: string, broken: boolean) {
  store.set({
    posts: store.get().posts.map((p) => (p.id === postId ? { ...p, status: broken ? 'confirmed' : 'dismissed' } : p)),
  });
}

/** The pinned note first, then the newest posts; dismissed reports are gone. */
export function useSpotWall(courtId: string): { pinned?: WallPost; posts: WallPost[]; openReports: WallPost[] } {
  const { posts } = useStore(store);
  return useMemo(() => {
    const here = posts.filter((p) => p.courtId === courtId && p.status !== 'dismissed');
    return {
      pinned: here.find((p) => p.pinned),
      posts: here.filter((p) => !p.pinned).sort((a, b) => b.at - a.at),
      openReports: here.filter((p) => p.kind === 'repair' && p.status === 'open'),
    };
  }, [posts, courtId]);
}

// ---------- newcomers ----------

export function greet(courtId: string, userId: string) {
  const key = `${courtId}:${userId}`;
  if (!store.get().greeted.includes(key)) store.set({ greeted: [...store.get().greeted, key] });
}

export function useGreeted(courtId: string): Set<string> {
  const { greeted } = useStore(store);
  return useMemo(
    () => new Set(greeted.filter((k) => k.startsWith(`${courtId}:`)).map((k) => k.slice(courtId.length + 1))),
    [greeted, courtId],
  );
}

// ---------- goal, badges ----------

/** Records the badge for reaching `week`'s goal (idempotent). */
export function earnBadge(courtId: string, week: number) {
  const { badges } = store.get();
  if (!badges.some((b) => b.courtId === courtId && b.week === week)) store.set({ badges: [...badges, { courtId, week }] });
}

export function wearBadge(courtId: string) {
  store.set({ worn: courtId });
}

export function useSpotBadges(): { badges: SpotBadge[]; worn?: string } {
  const { badges, worn } = useStore(store);
  return { badges, worn };
}

/** True the first time it's asked for this court and week: show the celebration once. */
export function takeCelebration(courtId: string, week: number): boolean {
  const key = `${courtId}:${week}`;
  if (store.get().celebrated.includes(key)) return false;
  store.set({ celebrated: [...store.get().celebrated, key] });
  return true;
}

// ---------- demo ----------

/**
 * Demo mode: a pinned note from the spot's first host and an open repair
 * report from another regular, so the wall and host tools have something to
 * show. Once per court. TODO(backend): delete with the other demo seeds.
 */
export function seedDemoWall(courtId: string, host: User | undefined, reporter: User | undefined, now = Date.now()) {
  if (store.get().demoSeeded.includes(courtId)) return;
  const posts: WallPost[] = [];
  if (host) {
    posts.push({
      id: uid(),
      courtId,
      author: host,
      text: 'Bringing spare paddles to the open hour. Come even if you have none!',
      at: now - 3 * HOUR,
      kind: 'note',
      pinned: true,
    });
  }
  if (reporter) {
    posts.push({ id: uid(), courtId, author: reporter, text: 'The net on table 1 is torn.', at: now - DAY, kind: 'repair', status: 'open' });
  }
  store.set({ posts: [...store.get().posts, ...posts], demoSeeded: [...store.get().demoSeeded, courtId] });
}
