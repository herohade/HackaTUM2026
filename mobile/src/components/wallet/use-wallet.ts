/**
 * Hooks for the Wallet and the result screen's two currencies: they read the
 * coin, points, games and shop stores and hand them to features/coins/activity.ts.
 */
import { useCallback, useMemo } from 'react';

import { walletActivity, type ActivityRow } from '@/features/coins/activity';
import { useMyLedger } from '@/features/coins/hooks';
import { useWardrobe } from '@/features/coins/wardrobe';
import { spotName } from '@/features/courts/format';
import { useCourts } from '@/features/courts/use-courts';
import { opponentOf } from '@/features/games/results';
import { useMyGames } from '@/features/games/store';
import { useT } from '@/features/i18n';
import { useMyPointsLog } from '@/features/points/store';
import { ME_ID } from '@/features/profile/store';

/** "Lately" is a glance, not a statement: the newest few rows. */
const ACTIVITY_LIMIT = 6;

/** courtId → "Westpark tables"; a court that left the map data still gets a name. */
export function useSpotNamer(): (courtId: string) => string {
  const t = useT();
  const { data } = useCourts();
  const byId = useMemo(() => new Map((data ?? []).map((c) => [c.id, c])), [data]);
  return useCallback(
    (courtId: string) => {
      const court = byId.get(courtId);
      return court ? spotName(court) : t('feed.aSpot');
    },
    [byId, t],
  );
}

export function useWalletActivity(): ActivityRow[] {
  const coins = useMyLedger();
  const points = useMyPointsLog();
  const { purchases } = useWardrobe();
  const games = useMyGames();
  const courtName = useSpotNamer();
  return useMemo(() => {
    const opponents = new Map(games.map((g) => [g.id, opponentOf(g, ME_ID).name]));
    return walletActivity({ coins, points, purchases, opponentName: (id) => opponents.get(id), courtName }, ACTIVITY_LIMIT);
  }, [coins, points, purchases, games, courtName]);
}
