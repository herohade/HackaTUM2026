/**
 * Buddy requests and one-on-one games, in memory.
 *
 * TODO(backend): the other player is simulated on this phone ("demo" functions
 * below). With a server, requests come from the other player's phone and their
 * result entry arrives as a push; the actions keep their signatures.
 */
import { useMemo } from 'react';

import { demoRegularArrives, getCommunity, isDemo, othersHereNow, useNow } from '@/features/community/store';
import type { Sport } from '@/features/courts/osm';
import {
  pickBuddy,
  recentlyMissed,
  REQUEST_BEST_OF,
  REQUEST_SECONDS,
  requestStatus,
  type BuddyRequest,
  type RequestOrigin,
  type RequestStatus,
} from '@/features/games/requests';
import {
  gameStatus,
  isCompleteScore,
  pastOpponents,
  withEntry,
  type Game,
  type GameStatus,
  type Score,
} from '@/features/games/results';
import { runWhenOnline } from '@/features/network/use-online';
import { markRequestRead, pushFeed } from '@/features/notifications/store';
import { recordGamePoints } from '@/features/points/store';
import { isSignedIn } from '@/features/profile/profile';
import { currentUser, getProfile, getSettings, ME_ID } from '@/features/profile/store';
import { createStore, uid, useStore } from '@/features/store/create-store';

const store = createStore<{ requests: BuddyRequest[]; games: Game[] }>({ requests: [], games: [] });

/** Demo: how long the simulated opponent takes to confirm on "her phone". */
const DEMO_CONFIRM_MS = 1600;
/** Demo: how long until a regular shows up when you're alone at a court. */
const DEMO_ARRIVAL_MS = 12000;

export function getGames(): Game[] {
  return store.get().games;
}

// ---------- requests ----------

export type FindBuddyResult = { kind: 'request'; requestId: string } | { kind: 'alone' };

/**
 * After checking in: pair you with someone at the court. Prefers people you
 * haven't played yet, and skips anyone whose request you just declined or
 * missed ("Find another buddy" means someone else). When nobody is there, a
 * regular is told (demo: one arrives after a while and sends you a request).
 */
export function findBuddy(courtId: string, sport: Sport): FindBuddyResult {
  const now = Date.now();
  const { requests, games } = store.get();
  const waiting = new Set(requests.filter((r) => requestStatus(r, now) === 'pending').map((r) => r.from.id));
  const missed = recentlyMissed(requests, ME_ID, now);
  const candidates = othersHereNow(courtId, now).filter((u) => !waiting.has(u.id) && !missed.has(u.id));
  const buddy = pickBuddy(candidates, pastOpponents(games, ME_ID));
  if (!buddy) {
    demoBuddyArrivesLater(courtId, sport);
    return { kind: 'alone' };
  }
  return { kind: 'request', requestId: receiveRequest(courtId, sport, buddy, 'found') };
}

/** A request from `from` to you. TODO(backend): created by the other player's phone. */
function receiveRequest(courtId: string, sport: Sport, from: BuddyRequest['from'], origin: RequestOrigin): string {
  const now = Date.now();
  const request: BuddyRequest = {
    id: uid(),
    courtId,
    sport,
    from,
    to: currentUser(),
    origin,
    createdAt: now,
    expiresAt: now + REQUEST_SECONDS * 1000,
  };
  store.set({ requests: [...store.get().requests, request] });
  if (getSettings().requests) pushFeed({ kind: 'match-request', requestId: request.id }, now);
  return request.id;
}

/**
 * "Find another buddy" from a closed request: only while you're still checked
 * in at that court (the check-in may have ended or timed out meanwhile).
 */
export function findAnotherBuddy(courtId: string, sport: Sport): FindBuddyResult | { kind: 'not-here' } {
  const now = Date.now();
  const here = getCommunity().checkIns.some((c) => c.user.id === ME_ID && c.courtId === courtId && c.until > now);
  if (!here) return { kind: 'not-here' };
  return findBuddy(courtId, sport);
}

export type AnswerResult =
  | { ok: true; gameId: string }
  | { ok: false; reason: 'not-found' | 'expired' | 'already-answered' | 'needs-profile' };

/** "Accept and play": starts a best-of-3 game between the two of you. Browsing without a profile can't play. */
export function acceptRequest(requestId: string): AnswerResult {
  if (!isSignedIn(getProfile())) return { ok: false, reason: 'needs-profile' };
  const now = Date.now();
  const request = store.get().requests.find((r) => r.id === requestId);
  const refusal = cannotAnswer(request, now);
  if (refusal || !request) return { ok: false, reason: refusal ?? 'not-found' };

  const game: Game = {
    id: uid(),
    courtId: request.courtId,
    sport: request.sport,
    players: [currentUser(), request.from],
    createdAt: now,
    bestOf: REQUEST_BEST_OF,
    requestId,
    result: { kind: 'open' },
  };
  store.set({
    games: [...store.get().games, game],
    requests: answer(requestId, { kind: 'accepted', at: now, gameId: game.id }),
  });
  markRequestRead(requestId);
  return { ok: true, gameId: game.id };
}

/**
 * "Cancel game" on Game on: the game didn't happen, so it goes, and with it
 * the coins it would earn (they're derived from games). Only before anyone
 * has entered a result.
 */
export function cancelGame(gameId: string): { ok: true } | { ok: false; reason: 'not-found' | 'has-result' } {
  const game = store.get().games.find((g) => g.id === gameId);
  if (!game) return { ok: false, reason: 'not-found' };
  if (game.result.kind !== 'open') return { ok: false, reason: 'has-result' };
  store.set({ games: store.get().games.filter((g) => g.id !== gameId) });
  return { ok: true };
}

/** "Not now". */
export function declineRequest(requestId: string): { ok: true } | { ok: false; reason: 'not-found' | 'expired' | 'already-answered' } {
  const now = Date.now();
  const request = store.get().requests.find((r) => r.id === requestId);
  const refusal = cannotAnswer(request, now);
  if (refusal) return { ok: false, reason: refusal };
  store.set({ requests: answer(requestId, { kind: 'declined', at: now }) });
  markRequestRead(requestId);
  return { ok: true };
}

function cannotAnswer(request: BuddyRequest | undefined, now: number): 'not-found' | 'expired' | 'already-answered' | undefined {
  if (!request) return 'not-found';
  const status = requestStatus(request, now);
  if (status === 'expired') return 'expired';
  if (status !== 'pending') return 'already-answered';
  return undefined;
}

function answer(requestId: string, value: NonNullable<BuddyRequest['answer']>): BuddyRequest[] {
  return store.get().requests.map((r) => (r.id === requestId ? { ...r, answer: value } : r));
}

// ---------- results ----------

export type ResultError = 'not-found' | 'invalid-score' | 'closed' | 'friendly-only';

/**
 * Enter (or fix) your score for a ranked game. It counts once your opponent
 * enters the same one. `score` is in `game.players` order (see `scoreFrom`).
 * With "Friendly games only" on you can't start a ranked result, only fix one
 * you entered before switching it on.
 */
export function submitScore(gameId: string, score: Score): { ok: true } | { ok: false; reason: ResultError } {
  const game = store.get().games.find((g) => g.id === gameId);
  if (!game) return { ok: false, reason: 'not-found' };
  if (!isCompleteScore(score, game.bestOf)) return { ok: false, reason: 'invalid-score' };
  if (!canStillEnter(game)) return { ok: false, reason: 'closed' };
  if (getSettings().friendlyOnly && !hasEntryBy(game, ME_ID)) return { ok: false, reason: 'friendly-only' };

  replaceGame(withEntry(game, { by: ME_ID, score, at: Date.now() }));
  demoOpponentConfirmsLater(gameId);
  return { ok: true };
}

function hasEntryBy(game: Game, userId: string): boolean {
  return game.result.kind === 'ranked' && game.result.entries.some((e) => e.by === userId);
}

/** "It was just a friendly game" / "Count it as a friendly game": no confirmation, no rank. */
export function markFriendly(gameId: string): { ok: true } | { ok: false; reason: 'not-found' | 'closed' } {
  const game = store.get().games.find((g) => g.id === gameId);
  if (!game) return { ok: false, reason: 'not-found' };
  if (!canStillEnter(game)) return { ok: false, reason: 'closed' };
  replaceGame({ ...game, result: { kind: 'friendly', at: Date.now() } });
  return { ok: true };
}

/** "Play a decider": a one-set ranked rematch that settles a disputed game. */
export function startDecider(gameId: string): { ok: true; gameId: string } | { ok: false; reason: 'not-found' | 'not-disputed' } {
  const game = store.get().games.find((g) => g.id === gameId);
  if (!game) return { ok: false, reason: 'not-found' };
  if (gameStatus(game, Date.now()).kind !== 'disputed') return { ok: false, reason: 'not-disputed' };

  const decider: Game = {
    id: uid(),
    courtId: game.courtId,
    sport: game.sport,
    players: game.players,
    createdAt: Date.now(),
    bestOf: 1,
    deciderOf: game.id,
    result: { kind: 'open' },
  };
  store.set({ games: [...store.get().games.map((g) => (g.id === game.id ? { ...g, deciderId: decider.id } : g)), decider] });
  return { ok: true, gameId: decider.id };
}

function canStillEnter(game: Game): boolean {
  const kind = gameStatus(game, Date.now()).kind;
  return kind === 'open' || kind === 'awaiting' || kind === 'disputed';
}

function replaceGame(next: Game) {
  store.set({ games: store.get().games.map((g) => (g.id === next.id ? next : g)) });
  // Community points are scored once, when the result is confirmed (no-op otherwise).
  recordGamePoints(next);
}

// ---------- hooks ----------

/** Re-renders every `tickMs` so countdowns and expiries update. */
export function useRequest(requestId: string | undefined, tickMs = 1000): { request?: BuddyRequest; status?: RequestStatus; now: number } {
  const { requests } = useStore(store);
  const now = useNow(tickMs);
  const request = requests.find((r) => r.id === requestId);
  return { request, status: request ? requestStatus(request, now) : undefined, now };
}

/** Requests to you that are still waiting for an answer. */
export function usePendingRequests(): BuddyRequest[] {
  const { requests } = useStore(store);
  const now = useNow(1000);
  return useMemo(() => requests.filter((r) => r.to.id === ME_ID && requestStatus(r, now) === 'pending'), [requests, now]);
}

export function useGame(gameId: string | undefined): { game?: Game; status?: GameStatus } {
  const { games } = useStore(store);
  const now = useNow();
  const game = games.find((g) => g.id === gameId);
  return { game, status: game ? gameStatus(game, now) : undefined };
}

/** Your games, newest first. */
export function useMyGames(): Game[] {
  const { games } = useStore(store);
  return useMemo(() => games.filter((g) => g.players.some((p) => p.id === ME_ID)).sort((a, b) => b.createdAt - a.createdAt), [games]);
}

/** For other stores and the coins hooks. */
export function useGames(): Game[] {
  return useStore(store).games;
}

// ---------- demo ----------
// TODO(backend): delete; the other player's phone does this. Everything here
// runs only while the demo seed is on (`isDemo`), so a build without the seed
// never confirms a result or sends a request on anyone's behalf.

/** Courts where a regular is already on the way, so repeated "Find a buddy" taps don't stack arrivals. */
const demoArrivalsPending = new Set<string>();

/** The other phone answers once your entry reaches it, so not while you're offline. */
function demoOpponentConfirmsLater(gameId: string) {
  if (!isDemo()) return;
  setTimeout(() => runWhenOnline(() => demoOpponentConfirms(gameId)), DEMO_CONFIRM_MS);
}

/** The opponent enters the same score you did (if they haven't answered yet). */
function demoOpponentConfirms(gameId: string) {
  const game = store.get().games.find((g) => g.id === gameId);
  if (!game || game.result.kind !== 'ranked' || gameStatus(game, Date.now()).kind !== 'awaiting') return;
  const mine = game.result.entries.find((e) => e.by === ME_ID);
  const opponent = game.players.find((p) => p.id !== ME_ID);
  if (!mine || !opponent) return;
  replaceGame(withEntry(game, { by: opponent.id, score: mine.score, at: Date.now() }));
  pushFeed({ kind: 'result-confirmed', gameId });
}

/**
 * Testing the dispute flow: the opponent enters the opposite score. Call it
 * from a __DEV__-only button right after submitting, before the demo confirm.
 */
export function demoOpponentDisputes(gameId: string) {
  if (!isDemo()) return;
  const game = store.get().games.find((g) => g.id === gameId);
  if (!game || game.result.kind !== 'ranked') return;
  const mine = game.result.entries.find((e) => e.by === ME_ID);
  const opponent = game.players.find((p) => p.id !== ME_ID);
  if (!mine || !opponent) return;
  replaceGame(withEntry(game, { by: opponent.id, score: [mine.score[1], mine.score[0]], at: Date.now() }));
  pushFeed({ kind: 'result-disputed', gameId });
}

/**
 * You're alone at the court: a regular shows up later and asks you for a game.
 * Not while you're hidden ("Show me at a spot" off: nobody can find you) and
 * not while you're offline (requests need a connection).
 */
function demoBuddyArrivesLater(courtId: string, sport: Sport) {
  if (!isDemo() || demoArrivalsPending.has(courtId)) return;
  demoArrivalsPending.add(courtId);
  setTimeout(
    () =>
      runWhenOnline(() => {
        demoArrivalsPending.delete(courtId);
        const now = Date.now();
        const mine = getCommunity().checkIns.find((c) => c.user.id === ME_ID && c.courtId === courtId && c.until > now);
        if (!mine || mine.hidden) return;
        const who = demoRegularArrives(courtId);
        receiveRequest(courtId, sport, who, 'arrived');
      }),
    DEMO_ARRIVAL_MS,
  );
}
