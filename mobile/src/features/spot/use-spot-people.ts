/**
 * A spot's regulars and hosts as users, for the spot page and Host tools.
 * In demo mode it also fills the spot wall once (a host's pinned note and a
 * repair report), whichever of the two screens opens first.
 */
import { useEffect, useMemo } from 'react';

import { useUsersById } from '@/features/coins/hooks';
import { isDemo } from '@/features/community/store';
import type { User } from '@/features/community/types';
import { t } from '@/features/i18n';
import { useSpotRegulars } from '@/features/points/store';
import type { PlayerRow } from '@/features/points/standings';
import { ME_ID } from '@/features/profile/store';
import { hostsOf } from '@/features/spot/hosts';
import { seedDemoWall } from '@/features/spot/store';

export function useSpotPeople(courtId: string): { rows: PlayerRow[]; regulars: User[]; hosts: User[]; iAmHost: boolean } {
  const rows = useSpotRegulars(courtId);
  const users = useUsersById();
  const people = useMemo(() => {
    const userOf = (userId: string): User => users.get(userId) ?? { id: userId, name: t('ranks.player') };
    const hosts = hostsOf(rows).map((r) => userOf(r.userId));
    return { rows, regulars: rows.map((r) => userOf(r.userId)), hosts, iAmHost: hosts.some((h) => h.id === ME_ID) };
  }, [rows, users]);

  useEffect(() => {
    const [host] = people.hosts;
    if (isDemo() && host) seedDemoWall(courtId, host, people.regulars.find((u) => u.id !== host.id));
  }, [courtId, people]);

  return people;
}
