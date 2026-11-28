/**
 * Buddy requests and one-on-one games.
 *
 * Two modes, same hooks and synchronous actions for the screens:
 * - **Backend** (EXPO_PUBLIC_API_URL set): optimistic local update followed by
 *   ordered HTTP writes; WebSocket broadcasts reload buddyRequests and games on
 *   every device so both players see the request, acceptance, score entries,
 *   disputes, and deciders in sync.
 * - **Demo** (no API URL): everything stays on this phone, with simulated arrivals
 *   and confirmations.
 */
import { useEffect, useMemo } from 'react';

import * as backend from '@/features/community/backend';
import {
  demoRegularArrives,
  ensureCourt,
  getCommunity,
  isDemo,
  localUser,
  othersHereNow,
  onCommunityStop,
  refreshTable,
  registerReloader,
  runRemote,
  serverAccountId,
  useNow,
} from '@/features/community/store';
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
  type GameEntry,
  type GameStatus,
  type Score,
} from '@/features/games/results';
import { runWhenOnline } from '@/features/network/use-online';
import { hasFeedItem, markRequestRead, pushFeed } from '@/features/notifications/store';
import { recordGamePoints, rescoreServerGames } from '@/features/points/store';
import { isSignedIn } from '@/features/profile/profile';
import { currentUser, getProfile, getSettings, ME_ID } from '@/features/profile/store';
import { createStore, uid, useStore } from '@/features/store/create-store';

const store = createStore<{ requests: BuddyRequest[]; games: Game[] }>({ requests: [], games: [] });

/** Demo: how long the simulated opponent takes to confirm on "her phone". */
const DEMO_CONFIRM_MS = 1600;
/** Demo: how long until a regular shows up when you're alone at a court. */
const DEMO_ARRIVAL_MS = 12000;

// ---------- backend sync ----------

/** In-flight optimistic writes so unrelated WebSocket reloads don't drop them before they land. */
const pendingRequests = new Map<string, BuddyRequest>();
const pendingRequestAnswers = new Map<string, NonNullable<BuddyRequest['answer']>>();
const pendingGames = new Map<string, Game>();
const pendingGameEntries = new Map<string, GameEntry>();
const pendingFriendly = new Set<string>();
const pendingDeciderLinks = new Map<string, string>();
/** Games cancelled on this phone, kept out of reloads until the server has deleted them. */
const cancelledGames = new Set<string>();

/** Remaps optimistic IDs when the server reuses an existing concurrent request/game/decider. */
const requestIdAliases = new Map<string, string>();
const gameIdAliases = new Map<string, string>();

let knownRequests: Set<string> | null = null;
const knownGameStatuses = new Map<string, GameStatus['kind']>();
const knownDisputeKeys = new Map<string, number>();
let gamesInitialized = false;

function resolveId(aliases: Map<string, string>, id: string | undefined): string | undefined {
  let cur = id;
  const seen = new Set<string>();
  while (cur && aliases.has(cur) && !seen.has(cur)) {
    seen.add(cur);
    cur = aliases.get(cur);
  }
  return cur;
}

function mapServerRequest(r: backend.ServerBuddyRequest): BuddyRequest {
  const myAccountId = serverAccountId();
  const iSentIt = myAccountId !== null && r.from.id === myAccountId;
  const answer = r.answer ?? pendingRequestAnswers.get(r.id);
  return {
    id: r.id,
    courtId: r.courtId,
    sport: r.sport,
    from: iSentIt ? localUser(r.to) : localUser(r.from),
    to: currentUser(),
    origin: iSentIt ? 'found' : 'arrived',
    createdAt: r.createdAt,
    expiresAt: r.expiresAt,
    ...(answer ? { answer } : {}),
  };
}

function mapServerGame(raw: Game): Game {
  const myAccountId = serverAccountId();
  const mapId = (id: string) => (myAccountId !== null && id === myAccountId ? ME_ID : id);
  const players: readonly [Game['players'][0], Game['players'][1]] = [localUser(raw.players[0]), localUser(raw.players[1])];
  const baseResult: Game['result'] =
    raw.result.kind === 'ranked'
      ? { kind: 'ranked', entries: raw.result.entries.map((e) => ({ ...e, by: mapId(e.by) })) }
      : raw.result;

  let game: Game = {
    ...raw,
    players,
    result: baseResult,
    ...(pendingDeciderLinks.has(raw.id) && !raw.deciderId ? { deciderId: pendingDeciderLinks.get(raw.id) } : {}),
  };

  if (pendingFriendly.has(game.id) && game.result.kind !== 'friendly') {
    game = { ...game, result: { kind: 'friendly', at: Date.now() } };
  } else {
    const pendingEntry = pendingGameEntries.get(game.id);
    if (pendingEntry && game.result.kind !== 'friendly') {
      const serverMine = game.result.kind === 'ranked' ? game.result.entries.find((e) => e.by === ME_ID) : undefined;
      if (!serverMine || serverMine.at < pendingEntry.at) {
        game = withEntry(game, pendingEntry);
      }
    }
  }
  return game;
}

function applyServerRequests(rows: backend.ServerBuddyRequest[]) {
  const now = Date.now();
  const mapped = rows.map(mapServerRequest);
  const byId = new Set(mapped.map((r) => r.id));
  const extra: BuddyRequest[] = [];
  for (const [optId, req] of pendingRequests) {
    const canonical = resolveId(requestIdAliases, optId) ?? optId;
    if (!byId.has(canonical)) extra.push(req);
  }
  const next = [...mapped, ...extra];
  store.set({ requests: next });

  if (getSettings().requests) {
    for (const r of mapped) {
      const isNew = knownRequests === null || !knownRequests.has(r.id);
      if (
        r.origin === 'arrived' &&
        isNew &&
        requestStatus(r, now) === 'pending' &&
        !hasFeedItem((i) => i.kind === 'match-request' && i.requestId === r.id)
      ) {
        pushFeed({ kind: 'match-request', requestId: r.id }, r.createdAt);
      }
    }
  }
  knownRequests = byId;
}

function applyServerGames(rows: Game[]) {
  const now = Date.now();
  const mapped = rows.filter((g) => !cancelledGames.has(g.id)).map(mapServerGame);
  const byId = new Set(mapped.map((g) => g.id));
  const extra: Game[] = [];
  for (const [optId, game] of pendingGames) {
    const canonical = resolveId(gameIdAliases, optId) ?? optId;
    if (!byId.has(canonical)) extra.push(game);
  }
  const next = [...mapped, ...extra];
  store.set({ games: next });

  rescoreServerGames(mapped);
  const chronological = [...mapped].sort((a, b) => a.createdAt - b.createdAt);
  for (const g of chronological) {
    if (!gamesInitialized || !g.players.some((p) => p.id === ME_ID)) continue;

    const status = gameStatus(g, now);
    const prevKind = knownGameStatuses.get(g.id);
    const latestEntry =
      g.result.kind === 'ranked' && g.result.entries.length > 0
        ? [...g.result.entries].sort((a, b) => b.at - a.at)[0]
        : undefined;

    if (
      status.kind === 'confirmed' &&
      prevKind !== 'confirmed' &&
      latestEntry?.by !== ME_ID &&
      !hasFeedItem((i) => i.kind === 'result-confirmed' && i.gameId === g.id)
    ) {
      pushFeed({ kind: 'result-confirmed', gameId: g.id }, status.at);
    }

    if (status.kind === 'disputed') {
      const prevDispute = knownDisputeKeys.get(g.id);
      if (prevDispute !== status.expiresAt && latestEntry?.by !== ME_ID) {
        pushFeed({ kind: 'result-disputed', gameId: g.id }, now);
      }
      knownDisputeKeys.set(g.id, status.expiresAt);
    }
    knownGameStatuses.set(g.id, status.kind);
  }

  if (!gamesInitialized) {
    for (const g of chronological) {
      const status = gameStatus(g, now);
      knownGameStatuses.set(g.id, status.kind);
      if (status.kind === 'disputed') knownDisputeKeys.set(g.id, status.expiresAt);
    }
    gamesInitialized = true;
  }
}

/** Signed out: the next account on this phone starts with no requests or games. */
onCommunityStop(() => {
  store.set({ requests: [], games: [] });
  for (const m of [pendingRequests, pendingRequestAnswers, pendingGames, pendingGameEntries, pendingDeciderLinks, requestIdAliases, gameIdAliases, knownGameStatuses, knownDisputeKeys]) m.clear();
  pendingFriendly.clear();
  cancelledGames.clear();
  knownRequests = null;
  gamesInitialized = false;
});

registerReloader('buddyRequests', backend.loadBuddyRequests, applyServerRequests);
registerReloader('games', backend.loadGames, applyServerGames);

export function getGames(): Game[] {
  return store.get().games;
}

// ---------- requests ----------

export type FindBuddyResult = { kind: 'request'; requestId: string } | { kind: 'alone' };

/**
 * After checking in: pair you with someone at the court, preferring people you
 * haven't played yet. A fresh check-in skips nobody who is there: "Nobody here
 * yet" must not appear while someone is checked in. (A cancelled game's request
 * comes back from the server as declined, so a cooldown here hid the buddy you
 * just cancelled with.) When nobody is there, a regular is told (demo: one
 * arrives after a while and sends you a request).
 */
export function findBuddy(courtId: string, sport: Sport): FindBuddyResult {
  return pairAtCourt(courtId, sport, new Set());
}

function pairAtCourt(courtId: string, sport: Sport, skip: ReadonlySet<string>): FindBuddyResult {
  const now = Date.now();
  const { requests, games } = store.get();
  const existing = requests.find((r) => r.courtId === courtId && requestStatus(r, now) === 'pending');
  if (existing) return { kind: 'request', requestId: existing.id };

  const waiting = new Set(requests.filter((r) => requestStatus(r, now) === 'pending').map((r) => r.from.id));
  const candidates = othersHereNow(courtId, now).filter((u) => !waiting.has(u.id) && !skip.has(u.id));
  const buddy = pickBuddy(candidates, pastOpponents(games, ME_ID));
  if (!buddy) {
    demoBuddyArrivesLater(courtId, sport);
    return { kind: 'alone' };
  }
  if (!backend.backendEnabled) {
    return { kind: 'request', requestId: receiveRequest(courtId, sport, buddy, 'found') };
  }

  const optId = uid();
  const request: BuddyRequest = {
    id: optId,
    courtId,
    sport,
    from: buddy,
    to: currentUser(),
    origin: 'found',
    createdAt: now,
    expiresAt: now + REQUEST_SECONDS * 1000,
  };
  pendingRequests.set(optId, request);
  store.set({ requests: [...requests, request] });
  if (getSettings().requests) pushFeed({ kind: 'match-request', requestId: optId }, now);

  runRemote(async () => {
    try {
      await ensureCourt(courtId);
      const res = await backend.createBuddyRequest({ id: optId, courtId, toUserId: buddy.id });
      if (res.id !== optId) requestIdAliases.set(optId, res.id);
    } finally {
      pendingRequests.delete(optId);
    }
  }, ['buddyRequests']);

  return { kind: 'request', requestId: optId };
}

/** A request from `from` to you (demo mode). */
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
 * "Another" means someone else: it skips anyone whose request you just
 * declined or missed (MISSED_COOLDOWN_MS).
 */
export function findAnotherBuddy(courtId: string, sport: Sport): FindBuddyResult | { kind: 'not-here' } {
  const now = Date.now();
  const here = getCommunity().checkIns.some((c) => c.user.id === ME_ID && c.courtId === courtId && c.until > now);
  if (!here) return { kind: 'not-here' };
  return pairAtCourt(courtId, sport, recentlyMissed(store.get().requests, ME_ID, now));
}

export type AnswerResult =
  | { ok: true; gameId: string }
  | { ok: false; reason: 'not-found' | 'expired' | 'already-answered' | 'needs-profile' };

/** "Accept and play": starts a best-of-3 game between the two of you. Browsing without a profile can't play. */
export function acceptRequest(requestId: string): AnswerResult {
  if (!isSignedIn(getProfile())) return { ok: false, reason: 'needs-profile' };
  const canonicalReqId = resolveId(requestIdAliases, requestId) ?? requestId;
  const now = Date.now();
  const request = store.get().requests.find((r) => r.id === canonicalReqId);
  const refusal = cannotAnswer(request, now);
  if (refusal || !request) return { ok: false, reason: refusal ?? 'not-found' };

  const optGameId = uid();
  const players: readonly [Game['players'][0], Game['players'][1]] =
    request.origin === 'found' ? [request.from, currentUser()] : [currentUser(), request.from];
  const game: Game = {
    id: optGameId,
    courtId: request.courtId,
    sport: request.sport,
    players,
    createdAt: now,
    bestOf: REQUEST_BEST_OF,
    requestId: canonicalReqId,
    result: { kind: 'open' },
  };
  const ans: NonNullable<BuddyRequest['answer']> = { kind: 'accepted', at: now, gameId: optGameId };

  if (backend.backendEnabled) {
    pendingGames.set(optGameId, game);
    pendingRequestAnswers.set(canonicalReqId, ans);
  }
  store.set({
    games: [...store.get().games, game],
    requests: answer(canonicalReqId, ans),
  });
  markRequestRead(canonicalReqId);
  if (canonicalReqId !== requestId) markRequestRead(requestId);

  if (backend.backendEnabled) {
    runRemote(async () => {
      try {
        const res = await backend.acceptBuddyRequest(canonicalReqId, optGameId);
        if (res.gameId !== optGameId) gameIdAliases.set(optGameId, res.gameId);
      } finally {
        pendingGames.delete(optGameId);
        pendingRequestAnswers.delete(canonicalReqId);
      }
    }, ['buddyRequests', 'games']);
  }

  return { ok: true, gameId: optGameId };
}

/**
 * "Cancel game" on Game on: the game didn't happen, so it goes, and with it
 * the coins it would earn (they're derived from games). Only before anyone
 * has entered a result.
 */
export function cancelGame(id: string): { ok: true } | { ok: false; reason: 'not-found' | 'has-result' } {
  const gameId = resolveId(gameIdAliases, id) ?? id;
  const game = store.get().games.find((g) => g.id === gameId);
  if (!game) return { ok: false, reason: 'not-found' };
  if (game.result.kind !== 'open') return { ok: false, reason: 'has-result' };
  store.set({ games: store.get().games.filter((g) => g.id !== gameId) });
  pendingGames.delete(id);
  if (backend.backendEnabled && serverAccountId() !== null) {
    cancelledGames.add(gameId);
    // On failure (e.g. the other player entered a result meanwhile) the reload brings the game back.
    runRemote(async () => {
      try {
        // The server may have renamed the game meanwhile (it reused an existing one).
        await backend.cancelGame(resolveId(gameIdAliases, gameId) ?? gameId);
      } finally {
        cancelledGames.delete(gameId);
      }
    }, ['games']);
  }
  return { ok: true };
}

/** "Not now". */
export function declineRequest(requestId: string): { ok: true } | { ok: false; reason: 'not-found' | 'expired' | 'already-answered' } {
  const canonicalReqId = resolveId(requestIdAliases, requestId) ?? requestId;
  const now = Date.now();
  const request = store.get().requests.find((r) => r.id === canonicalReqId);
  const refusal = cannotAnswer(request, now);
  if (refusal) return { ok: false, reason: refusal };
  const ans: NonNullable<BuddyRequest['answer']> = { kind: 'declined', at: now };

  if (backend.backendEnabled) pendingRequestAnswers.set(canonicalReqId, ans);
  store.set({ requests: answer(canonicalReqId, ans) });
  markRequestRead(canonicalReqId);
  if (canonicalReqId !== requestId) markRequestRead(requestId);

  if (backend.backendEnabled) {
    runRemote(async () => {
      try {
        await backend.declineBuddyRequest(canonicalReqId);
      } finally {
        pendingRequestAnswers.delete(canonicalReqId);
      }
    }, ['buddyRequests']);
  }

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
  const canonicalGameId = resolveId(gameIdAliases, gameId) ?? gameId;
  const game = store.get().games.find((g) => g.id === canonicalGameId);
  if (!game) return { ok: false, reason: 'not-found' };
  if (!isCompleteScore(score, game.bestOf)) return { ok: false, reason: 'invalid-score' };
  if (!canStillEnter(game)) return { ok: false, reason: 'closed' };
  if (getSettings().friendlyOnly && !hasEntryBy(game, ME_ID)) return { ok: false, reason: 'friendly-only' };

  const entry: GameEntry = { by: ME_ID, score, at: Date.now() };
  if (backend.backendEnabled) pendingGameEntries.set(canonicalGameId, entry);
  replaceGame(withEntry(game, entry));

  if (backend.backendEnabled) {
    runRemote(async () => {
      try {
        await backend.submitGameScore(canonicalGameId, score);
      } finally {
        pendingGameEntries.delete(canonicalGameId);
      }
    }, ['games']);
  } else {
    demoOpponentConfirmsLater(canonicalGameId);
  }
  return { ok: true };
}

function hasEntryBy(game: Game, userId: string): boolean {
  return game.result.kind === 'ranked' && game.result.entries.some((e) => e.by === userId);
}

/** "It was just a friendly game" / "Count it as a friendly game": no confirmation, no rank. */
export function markFriendly(gameId: string): { ok: true } | { ok: false; reason: 'not-found' | 'closed' } {
  const canonicalGameId = resolveId(gameIdAliases, gameId) ?? gameId;
  const game = store.get().games.find((g) => g.id === canonicalGameId);
  if (!game) return { ok: false, reason: 'not-found' };
  if (!canStillEnter(game)) return { ok: false, reason: 'closed' };

  if (backend.backendEnabled) pendingFriendly.add(canonicalGameId);
  replaceGame({ ...game, result: { kind: 'friendly', at: Date.now() } });

  if (backend.backendEnabled) {
    runRemote(async () => {
      try {
        await backend.markGameFriendly(canonicalGameId);
      } finally {
        pendingFriendly.delete(canonicalGameId);
      }
    }, ['games']);
  }
  return { ok: true };
}

/** "Play a decider": a one-set ranked rematch that settles a disputed game. */
export function startDecider(gameId: string): { ok: true; gameId: string } | { ok: false; reason: 'not-found' | 'not-disputed' } {
  const canonicalGameId = resolveId(gameIdAliases, gameId) ?? gameId;
  const game = store.get().games.find((g) => g.id === canonicalGameId);
  if (!game) return { ok: false, reason: 'not-found' };
  if (gameStatus(game, Date.now()).kind !== 'disputed') return { ok: false, reason: 'not-disputed' };

  const optDeciderId = uid();
  const decider: Game = {
    id: optDeciderId,
    courtId: game.courtId,
    sport: game.sport,
    players: game.players,
    createdAt: Date.now(),
    bestOf: 1,
    deciderOf: game.id,
    result: { kind: 'open' },
  };
  if (backend.backendEnabled) {
    pendingGames.set(optDeciderId, decider);
    pendingDeciderLinks.set(canonicalGameId, optDeciderId);
  }
  store.set({
    games: [...store.get().games.map((g) => (g.id === game.id ? { ...g, deciderId: optDeciderId } : g)), decider],
  });

  if (backend.backendEnabled) {
    runRemote(async () => {
      try {
        const res = await backend.createDecider(canonicalGameId, optDeciderId);
        if (res.gameId !== optDeciderId) gameIdAliases.set(optDeciderId, res.gameId);
      } finally {
        pendingGames.delete(optDeciderId);
        pendingDeciderLinks.delete(canonicalGameId);
      }
    }, ['games']);
  }
  return { ok: true, gameId: optDeciderId };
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
  const resolved = resolveId(requestIdAliases, requestId);
  const request = requests.find((r) => r.id === resolved);
  const status = request ? requestStatus(request, now) : undefined;
  // While it waits for an answer, check the server every few seconds too: a missed
  // realtime update must not turn your buddy's "accept" into "No worries".
  const waiting = status === 'pending';
  useEffect(() => {
    if (!waiting) return;
    const poll = setInterval(() => refreshTable('buddyRequests'), REQUEST_POLL_MS);
    return () => clearInterval(poll);
  }, [waiting]);
  return { request, status, now };
}

const REQUEST_POLL_MS = 3000;

/** Requests to you that are still waiting for an answer. */
export function usePendingRequests(): BuddyRequest[] {
  const { requests } = useStore(store);
  const now = useNow(1000);
  return useMemo(() => requests.filter((r) => r.to.id === ME_ID && requestStatus(r, now) === 'pending'), [requests, now]);
}

export function useGame(gameId: string | undefined): { game?: Game; status?: GameStatus } {
  const { games } = useStore(store);
  const now = useNow();
  const resolved = resolveId(gameIdAliases, gameId);
  const game = games.find((g) => g.id === resolved);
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
