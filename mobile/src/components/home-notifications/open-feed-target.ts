import { router } from 'expo-router';

import type { FeedTarget } from '@/features/home/home-feed';

/** Goes where a tapped notification leads (decided in features/home/home-feed.ts). */
export function openFeedTarget(target: FeedTarget) {
  switch (target.screen) {
    case 'court':
      router.push({ pathname: '/court/[id]', params: { id: target.courtId } });
      return;
    case 'request':
      router.push({ pathname: '/request/[id]', params: { id: target.requestId } });
      return;
    case 'result':
      router.push({ pathname: '/result/[id]', params: { id: target.gameId } });
      return;
    case 'dispute':
      router.push({ pathname: '/dispute/[id]', params: { id: target.gameId } });
      return;
    case 'ranks':
      router.navigate('/ranks');
      return;
    case 'recap':
      router.push({ pathname: '/recap', params: { week: String(target.week) } });
  }
}
