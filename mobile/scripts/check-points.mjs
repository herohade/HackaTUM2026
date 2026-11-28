#!/usr/bin/env node
// Checks the community-point rules (README, "Fair play") in
// src/features/points/rules.ts. Usage (from mobile/): npm run check-points
import assert from 'node:assert/strict';

import {
  applyCap,
  berlinDay,
  berlinWeek,
  communityPoints,
  nextWeeklyReset,
  POINTS,
  scoreGames,
} from '../src/features/points/rules.ts';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const SEASON = { from: Date.UTC(2026, 10, 1), to: Date.UTC(2027, 0, 1) };
const seasonOf = () => SEASON;

/** Berlin wall-clock time in winter (UTC+1). */
const winter = (y, m, d, h, min = 0) => Date.UTC(y, m - 1, d, h - 1, min);

let checkIns = [];
let games = [];
let n = 0;

function checkIn(userId, courtId, at, verified = true) {
  checkIns.push({ userId, courtId, from: at - 10 * 60_000, until: at + HOUR, verified });
}

/** A confirmed game with both players checked in at `courtId`. */
function game(a, b, at, { courtId = 'court-1', checkedIn = true, confirmed = true } = {}) {
  if (checkedIn) {
    checkIn(a, courtId, at);
    checkIn(b, courtId, at);
  }
  const g = { id: `g${++n}`, courtId, players: [a, b], startedAt: at - 20 * 60_000, playedAt: at, confirmed };
  games.push(g);
  return g;
}

function reset() {
  checkIns = [];
  games = [];
}

const score = () => scoreGames(games, checkIns, seasonOf);
const of = (records, gameId, userId) => {
  const r = records.find((x) => x.gameId === gameId);
  assert.equal(r.kind, 'counted', `${gameId} should count`);
  return r.players.find((p) => p.userId === userId);
};
const line = (p, reason) => p.lines.find((l) => l.reason === reason)?.amount ?? 0;

/**
 * Two people with history: checked in on two earlier days and played two
 * other people each, so they count as new buddies. Played on another court
 * a week earlier, so nothing they do later lands on the same day or week.
 */
function established(...users) {
  const start = winter(2026, 11, 2, 10); // Monday 2 Nov
  users.forEach((u, i) => {
    checkIn(u, 'court-old', start - DAY);
    game(u, `${u}-friend-a`, start + i * 2 * HOUR, { courtId: 'court-old' });
    game(u, `${u}-friend-b`, start + (i * 2 + 1) * HOUR, { courtId: 'court-old' });
  });
}

// ---------- Berlin calendar ----------
{
  const sunday = winter(2026, 11, 29, 23, 30);
  const monday = winter(2026, 11, 30, 0, 30);
  assert.equal(berlinWeek(monday) - berlinWeek(sunday), 1, 'Sunday 23:30 and Monday 00:30 Berlin are different weeks');
  assert.equal(berlinDay(monday) - berlinDay(sunday), 1);
  assert.equal(nextWeeklyReset(sunday), winter(2026, 11, 30, 0), 'reset is Monday 00:00 Berlin');
  // Summer time: Monday 00:30 CEST is Sunday 22:30 UTC.
  const summerMonday = Date.UTC(2026, 5, 29, 22, 30);
  const summerSunday = Date.UTC(2026, 5, 28, 21, 30);
  assert.equal(berlinWeek(summerMonday) - berlinWeek(summerSunday), 1, 'summer-time Monday is a new week');
  assert.equal(nextWeeklyReset(summerSunday), Date.UTC(2026, 5, 28, 22), 'Monday 00:00 CEST');
  // Across the October switch (25 Oct 2026, a Sunday).
  assert.equal(nextWeeklyReset(Date.UTC(2026, 9, 25, 12)), Date.UTC(2026, 9, 25, 23), 'Monday 26 Oct 00:00 CET');
  // Week 0 starts Monday 29 Dec 1969.
  assert.equal(berlinWeek(Date.UTC(1970, 0, 4, 12)), 0);
  assert.equal(berlinWeek(Date.UTC(1970, 0, 5, 12)), 1);
}

// ---------- same opponent in one week: full, half, nothing; Monday resets ----------
{
  reset();
  established('ana', 'ben');
  const t = winter(2026, 11, 25, 18); // Wednesday
  const g1 = game('ana', 'ben', t);
  const g2 = game('ana', 'ben', t + DAY); // Thursday
  const g3 = game('ana', 'ben', t + 2 * DAY); // Friday
  const g4 = game('ana', 'ben', winter(2026, 11, 29, 23, 30)); // Sunday night
  const g5 = game('ana', 'ben', winter(2026, 11, 30, 0, 30)); // Monday, just after the reset
  const r = score();
  assert.deepEqual([g1, g2, g3, g4, g5].map((g) => of(r, g.id, 'ana').gameOfWeek), [1, 2, 3, 4, 1]);
  assert.deepEqual([g1, g2, g3, g4, g5].map((g) => line(of(r, g.id, 'ana'), 'game')), [10, 5, 0, 0, 10]);
  assert.equal(line(of(r, g1.id, 'ana'), 'new-buddy'), POINTS.newBuddy, 'first game ever: new buddy bonus');
  assert.equal(line(of(r, g1.id, 'ben'), 'new-buddy'), POINTS.newBuddy, 'for both players');
  assert.equal(line(of(r, g5.id, 'ana'), 'new-buddy'), 0, 'only once');
  assert.equal(of(r, g3.id, 'ana').total, 0, 'third game this week: coins only');
}

// ---------- fresh accounts don't count as a new buddy until they qualify ----------
{
  reset();
  established('ana', 'ben', 'cem');
  const day1 = winter(2026, 11, 24, 18);
  const g1 = game('ana', 'fresh', day1);
  let r = score();
  assert.equal(line(of(r, g1.id, 'ana'), 'new-buddy'), 0, 'fresh account is no new buddy');
  assert.equal(line(of(r, g1.id, 'fresh'), 'new-buddy'), POINTS.newBuddy, 'but the fresh account gets one for ana');
  assert.equal(line(of(r, g1.id, 'ana'), 'welcome'), POINTS.welcome, 'ana welcomed a first-time visitor');
  assert.equal(line(of(r, g1.id, 'fresh'), 'first-visit'), POINTS.welcome, 'and was welcomed');
  assert.equal(r.find((x) => x.gameId === g1.id).spotBonus, POINTS.welcome, 'the spot gets a welcome bonus');

  // Day 2: plays ben. Two check-in days, but only one other person besides ben.
  const g2 = game('fresh', 'ben', day1 + DAY);
  r = score();
  assert.equal(line(of(r, g2.id, 'ben'), 'new-buddy'), 0, 'two days but only one other opponent: not yet');
  assert.equal(line(of(r, g2.id, 'ben'), 'welcome'), 0, 'not their first visit any more');

  // Then cem: fresh has played ana and ben (two others) on two days.
  const g3 = game('fresh', 'cem', day1 + DAY + 2 * HOUR);
  r = score();
  assert.equal(line(of(r, g3.id, 'cem'), 'new-buddy'), POINTS.newBuddy, 'qualified: counts as a new buddy');

  // Ana's first game with them since they qualified still earns the bonus.
  const g4 = game('ana', 'fresh', day1 + 2 * DAY);
  r = score();
  assert.equal(line(of(r, g4.id, 'ana'), 'new-buddy'), POINTS.newBuddy, 'ana gets it once they qualify');
  assert.equal(line(of(r, g4.id, 'ana'), 'game'), 5, 'still the second game this week');

  // Two fresh accounts can't vouch for each other with games among themselves only.
  reset();
  const d = winter(2026, 11, 24, 18);
  checkIn('x', 'court-1', d - DAY);
  checkIn('y', 'court-1', d - DAY);
  const gx = game('x', 'y', d);
  r = score();
  assert.equal(line(of(r, gx.id, 'x'), 'new-buddy'), 0);
  assert.equal(line(of(r, gx.id, 'y'), 'new-buddy'), 0);
}

// ---------- daily cap per person ----------
{
  reset();
  const opponents = ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'];
  established('ana', ...opponents);
  const t = winter(2026, 11, 26, 12);
  const ids = opponents.map((o, i) => game('ana', o, t + i * HOUR, { courtId: `court-${i}` }).id);
  const r = score();
  const totals = ids.map((id) => of(r, id, 'ana').total);
  assert.equal(totals.reduce((a, b) => a + b, 0), POINTS.dailyCap, 'ana stops at the daily cap');
  assert.ok(of(r, ids.at(-1), 'ana').capped > 0, 'the cap is reported');
  assert.equal(of(r, ids.at(-1), 'b6').capped, 0, 'the cap is per person');
  // Next Berlin day: room again.
  const next = game('ana', 'b1', winter(2026, 11, 27, 12), { courtId: 'court-0' });
  assert.equal(of(score(), next.id, 'ana').total, 5, 'new day, room again (second game with b1 this week)');
  assert.deepEqual(applyCap([{ reason: 'game', amount: 10 }, { reason: 'new-buddy', amount: 15 }], 12), {
    lines: [{ reason: 'game', amount: 10 }, { reason: 'new-buddy', amount: 2 }],
    capped: 13,
    total: 12,
  });
}

// ---------- fake games: both checked in at the spot, both confirmed ----------
{
  reset();
  established('ana', 'ben');
  const t = winter(2026, 11, 25, 18);
  // Spaced 3 hours apart so no check-in overlaps the next game.
  const unconfirmed = game('ana', 'ben', t, { confirmed: false });
  const remote = game('ana', 'ben', t + 3 * HOUR, { checkedIn: false });
  checkIn('ana', 'court-1', t + 6 * HOUR);
  checkIn('ben', 'court-1', t + 6 * HOUR, false);
  const unverified = game('ana', 'ben', t + 6 * HOUR, { checkedIn: false });
  checkIn('ana', 'court-1', t + 9 * HOUR);
  checkIn('ben', 'court-2', t + 9 * HOUR);
  const elsewhere = game('ana', 'ben', t + 9 * HOUR, { checkedIn: false });
  const r = score();
  const reason = (g) => r.find((x) => x.gameId === g.id);
  assert.equal(reason(unconfirmed).kind, 'not-counted');
  assert.equal(reason(unconfirmed).reason, 'not-confirmed');
  assert.equal(reason(remote).reason, 'not-checked-in');
  assert.equal(reason(unverified).reason, 'not-checked-in', 'an unverified check-in is not enough');
  assert.equal(reason(elsewhere).reason, 'not-checked-in', 'both at the same spot');
  // Games that didn't count don't use up the week.
  const real = game('ana', 'ben', t + 12 * HOUR);
  assert.equal(of(score(), real.id, 'ana').gameOfWeek, 1);
}

// ---------- new spot once per season ----------
{
  reset();
  established('ana', 'ben', 'cem');
  const t = winter(2026, 11, 24, 18);
  const g1 = game('ana', 'ben', t, { courtId: 'court-9' });
  const g2 = game('ana', 'cem', t + DAY, { courtId: 'court-9' });
  const r = score();
  assert.equal(line(of(r, g1.id, 'ana'), 'new-spot'), POINTS.newSpot);
  assert.equal(line(of(r, g2.id, 'ana'), 'new-spot'), 0, 'same spot, same season');
  const nextSeason = { from: SEASON.to, to: SEASON.to + 28 * DAY };
  const g3 = game('ana', 'cem', SEASON.to + DAY, { courtId: 'court-9' });
  const again = communityPoints(g3, { checkIns, records: r }, nextSeason);
  assert.equal(line(again.players[0], 'new-spot'), POINTS.newSpot, 'new season, new spot again');
}

// ---------- farming one friend hits a ceiling ----------
{
  reset();
  established('ana', 'ben');
  for (let d = 0; d < 7; d++) for (let k = 0; k < 5; k++) game('ana', 'ben', winter(2026, 11, 23 + d, 10 + k));
  const r = score();
  const week = r.filter((x) => x.kind === 'counted' && x.at >= winter(2026, 11, 23, 0) && x.at < winter(2026, 11, 30, 0));
  const total = week.reduce((s, x) => s + x.players.find((p) => p.userId === 'ana').total, 0);
  assert.equal(total, 10 + 5 + POINTS.newBuddy + POINTS.newSpot, '35 games with one friend in a week: 40 points, ever');
}

console.log('OK: community points follow the fair-play rules (repeat opponent, Monday reset, new buddy gating, cap, check-ins).');
