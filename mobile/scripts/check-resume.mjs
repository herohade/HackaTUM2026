#!/usr/bin/env node
// Checks which game the app reopens after a restart, and what Game on says
// while its game isn't loaded (design "13 Game on"): src/features/games/resume.ts
// and src/features/games/game-on.ts. Usage (from mobile/): npm run check-resume
import assert from 'node:assert/strict';

import { missingGameView } from '../src/features/games/game-on.ts';
import { pickResume, RESUME_WINDOW_MS } from '../src/features/games/resume.ts';

const ME = 'me';
const LENA = { id: 'lena', name: 'Lena' };
const NOW = Date.UTC(2026, 10, 28, 18);
const MINUTE = 60_000;

let n = 0;
/** A game between you and Lena, accepted `ago` ms before NOW. */
function game({ ago = 10 * MINUTE, result = { kind: 'open' }, players = [{ id: ME, name: 'You' }, LENA], ...rest } = {}) {
  return { id: `g${++n}`, courtId: 'court-1', sport: 'table_tennis', players, createdAt: NOW - ago, bestOf: 3, result, ...rest };
}
const entry = (by, ago = 2 * MINUTE) => ({ by, score: [2, 1], at: NOW - ago });
const ranked = (...entries) => ({ kind: 'ranked', entries });
const pick = (...games) => pickResume(games, ME, NOW);

// ---------- a game still being played goes back to Game on ----------
{
  const g = game();
  assert.deepEqual(pick(g), { screen: 'game', gameId: g.id, courtId: 'court-1', opponentName: 'Lena', since: g.createdAt });
  // You can be either player.
  const second = game({ players: [LENA, { id: ME, name: 'You' }] });
  assert.equal(pick(second)?.opponentName, 'Lena', 'the opponent is the other player, whichever side you are');
}

// ---------- an open game from long ago is forgotten ----------
{
  assert.equal(pick(game({ ago: RESUME_WINDOW_MS })), null, 'exactly at the window: stale');
  assert.equal(pick(game({ ago: RESUME_WINDOW_MS + MINUTE })), null, 'older: stale');
  assert.equal(pick(game({ ago: RESUME_WINDOW_MS - MINUTE }))?.screen, 'game', 'just inside the window');
}

// ---------- the other player entered the score: Result, to confirm ----------
{
  const g = game({ result: ranked(entry(LENA.id)) });
  assert.deepEqual(pick(g), { screen: 'result', gameId: g.id, courtId: 'court-1', opponentName: 'Lena', since: NOW - 2 * MINUTE });
  // The window counts from their entry, not from the accept.
  assert.equal(pick(game({ ago: RESUME_WINDOW_MS + MINUTE, result: ranked(entry(LENA.id)) }))?.screen, 'result');
  assert.equal(pick(game({ result: ranked(entry(LENA.id, RESUME_WINDOW_MS)) })), null, 'their entry is too old');
}

// ---------- nothing left for you to do ----------
{
  assert.equal(pick(game({ result: ranked(entry(ME)) })), null, 'you entered it: waiting on them, not on you');
  assert.equal(pick(game({ result: ranked(entry(ME), entry(LENA.id)) })), null, 'both entered: done or disputed');
  assert.equal(pick(game({ result: { kind: 'friendly', at: NOW - MINUTE } })), null, 'friendly games are finished');
  assert.equal(pick(game({ deciderId: 'g-decider' })), null, 'a game with a decider is settled by the decider');
  assert.equal(pick(game({ players: [LENA, { id: 'max', name: 'Max' }] })), null, 'not your game');
  assert.equal(pick(), null, 'no games');
}

// ---------- several: the newest wins ----------
{
  const older = game({ ago: 50 * MINUTE });
  const newer = game({ ago: 5 * MINUTE, result: ranked(entry(LENA.id)) });
  const done = game({ ago: MINUTE, result: { kind: 'friendly', at: NOW } });
  assert.equal(pick(older, newer, done)?.gameId, newer.id);
  assert.equal(pick(newer, older)?.gameId, newer.id, 'order of the list does not matter');
}

// ---------- Game on without its game: never "Game cancelled" while it may still load ----------
{
  const missing = (input) =>
    missingGameView({ backend: 'online', restoring: false, seenOpponent: null, cancelledHere: false, joinWindowOpen: false, ...input }).kind;
  assert.equal(missing({ backend: 'signed-out', restoring: true }), 'joining', 'a browser reload or cold-start link while the session is restored');
  assert.equal(missing({ backend: 'connecting' }), 'joining', 'signed in, the games still loading');
  assert.equal(missing({ joinWindowOpen: true }), 'joining', 'the games reload since opening has not landed yet');
  assert.equal(missing({ seenOpponent: 'Lena' }), 'cancelled-by-them');
  assert.equal(missing({ seenOpponent: 'Lena', cancelledHere: true }), 'cancelled', 'you cancelled it yourself');
  assert.equal(missing({ backend: 'error' }), 'unreachable');
  assert.equal(missing({}), 'cancelled', 'reloaded and not there: gone');
  assert.equal(missing({ backend: 'signed-out' }), 'cancelled', 'signed out, nothing being restored');
}

console.log('OK: the app reopens the right game after a restart (Game on, Result to confirm, or nothing), and Game on waits while its game may still load.');
