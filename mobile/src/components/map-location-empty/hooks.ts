/**
 * Hooks shared by the map, "Location is off" and "Nobody here yet". They read
 * the stores and call the pure rules in features/; the screens stay thin.
 */
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo } from 'react';

import { checkInCoinPreview, coinsFromCheckIn } from '@/features/coins/map-check-in-coins';
import { useMyLedger } from '@/features/coins/hooks';
import { DEFAULT_CHECK_IN_MINUTES } from '@/features/community/check-in';
import { useCommunity, useNow } from '@/features/community/store';
import type { CheckIn } from '@/features/community/types';
import { useGames } from '@/features/games/store';
import { locationGate, type LocationGate } from '@/features/location/map-gate';
import { useLocation } from '@/features/location/use-location';
import { useMe } from '@/features/profile/store';

export function useLocationGate(): LocationGate {
  return locationGate(useLocation());
}

/** Coins a check-in at this spot would earn you right now (0 if you already got today's). */
export function useCheckInCoinPreview(courtId: string): number {
  const { checkIns, openHours } = useCommunity();
  const games = useGames();
  const me = useMe();
  const now = useNow(60000);
  return useMemo(
    () => checkInCoinPreview({ checkIns, games, openHours }, me, courtId, now, DEFAULT_CHECK_IN_MINUTES),
    [checkIns, games, openHours, me, courtId, now],
  );
}

/** Coins your current check-in earned ("You still get 10 coins for showing up"). */
export function useCoinsFromCheckIn(myCheckIn: CheckIn | undefined): number {
  const ledger = useMyLedger();
  return myCheckIn ? coinsFromCheckIn(ledger, myCheckIn) : 0;
}

// Module state on purpose: "Location is off" opens by itself at most once per
// app session, however often the map is opened. The locate and check-in
// buttons open it again on demand.
let offeredThisSession = false;

/** Opens "Location is off" when the map comes into focus and location is denied or switched off. */
export function useOfferLocationOnce(gate: LocationGate) {
  useFocusEffect(
    useCallback(() => {
      if (gate !== 'off' || offeredThisSession) return;
      offeredThisSession = true;
      router.push('/location-off');
    }, [gate]),
  );
}
