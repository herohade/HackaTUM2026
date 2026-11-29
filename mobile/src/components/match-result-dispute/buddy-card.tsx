/**
 * Who you're about to play on "12 Buddy found" (Match.dc.html:94-101): their
 * avatar, name, sport and why you might know them, plus the new-buddy coins
 * when this is your first game together.
 */
import { Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Coin } from '@/components/coin-badge';
import { PopIn, SlideIn } from '@/components/motion';
import { COINS } from '@/features/coins/ledger';
import { useCommunity } from '@/features/community/store';
import { districtById } from '@/features/districts/districts';
import { buddySubline, isRegularAt } from '@/features/games/match-request';
import type { BuddyRequest } from '@/features/games/requests';
import { playedBefore } from '@/features/games/results';
import { useGames } from '@/features/games/store';
import { sportLabel, t } from '@/features/i18n';
import { ME_ID } from '@/features/profile/store';
import { colors, fonts, radius, space, type } from '@/theme/tokens';

const AVATAR_SIZE = 56;
const CHIP_HEIGHT = 36;
const CHIP_COIN = 20;
/** The card slides in once the bubble has popped, the chip after it. */
const CARD_DELAY_MS = 150;
const CHIP_DELAY_MS = 450;

type CardFacts = { name: string; userId: string; subline: string; bonus: number | null };

export function BuddyCard({ request }: { request: BuddyRequest }) {
  const facts = useCardFacts(request);
  return (
    <SlideIn distance={14} delay={CARD_DELAY_MS}>
      <View
        accessible
        accessibilityLabel={spokenCard(facts)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.md,
          paddingVertical: space.md,
          paddingHorizontal: space.cozy,
          borderRadius: radius.xxl,
          backgroundColor: colors.card,
        }}
      >
        <Avatar name={facts.name} id={facts.userId} size={AVATAR_SIZE} />
        <View style={{ flex: 1, gap: space.xxs }}>
          <Text numberOfLines={1} style={[type.heading, { color: colors.text }]}>
            {facts.name}
          </Text>
          {/* Two lines: beside the coin chip "Table tennis · Regular here" didn't fit on one at 390 pt. */}
          <Text numberOfLines={2} style={[type.chip, { fontFamily: fonts.bodyBold, color: colors.muted }]}>
            {facts.subline}
          </Text>
        </View>
        {facts.bonus !== null ? <BonusChip amount={facts.bonus} /> : null}
      </View>
    </SlideIn>
  );
}

function useCardFacts(request: BuddyRequest): CardFacts {
  const { members } = useCommunity();
  const games = useGames();
  const them = request.from;
  const district = them.district === undefined ? undefined : districtById(them.district).short;
  const subline = buddySubline(sportLabel(request.sport), isRegularAt(them.id, request.courtId, members), district);
  // Judged at the time of the request, so the chip doesn't vanish once the game is played.
  const isNew = !playedBefore(games, ME_ID, them.id, request.createdAt);
  return { name: them.name, userId: them.id, subline, bonus: isNew ? COINS.newBuddy : null };
}

function spokenCard({ name, subline, bonus }: CardFacts): string {
  const parts = [name, subline];
  if (bonus !== null) parts.push(t('buddy.bonusA11y', { count: bonus }));
  return parts.join('. ');
}

/** The coins actually paid for a first game together (the design's "+15" is points this phone can't promise). */
function BonusChip({ amount }: { amount: number }) {
  return (
    <PopIn delay={CHIP_DELAY_MS}>
      <View
        style={{
          height: CHIP_HEIGHT,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.xs,
          paddingHorizontal: space.md,
          borderRadius: radius.xs,
          backgroundColor: colors.primarySoft,
        }}
      >
        <Text style={[type.subhead, { color: colors.primaryText, fontVariant: ['tabular-nums'] }]}>+{amount}</Text>
        <Coin size={CHIP_COIN} />
      </View>
    </PopIn>
  );
}
