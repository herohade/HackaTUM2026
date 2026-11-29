import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { CoinDrop, SlideIn } from '@/components/motion';
import { TextLink } from '@/components/welcome-offline/text-link';
import type { SpotPoints } from '@/features/games/match-result';
import { t } from '@/features/i18n';
import { chunky, colors, insetShade, radius, space, type } from '@/theme/tokens';

type Props = {
  /** Coins this game paid you (resultCoins). */
  coins: number;
  points: SpotPoints;
  /** The other player's name when this was your first game together. */
  newBuddy?: string;
  /** Short name of the district the spot scores for; missing for a court outside the map data. */
  district?: string;
  onDone: () => void;
  onSeeRanks: () => void;
};

/**
 * Design "14 Result", done state (Result.dc.html:89-107): an orange Coins tile
 * and a purple Spot points tile, a mint strip naming a new buddy and what the
 * district got, then "Done" home and "See the ranks".
 */
export function ResultRewards({ coins, points, newBuddy, district, onDone, onSeeRanks }: Props) {
  return (
    <View style={{ gap: space.cozy }}>
      <View style={{ flexDirection: 'row', gap: space.snug }}>
        <CoinsTile coins={coins} />
        <PointsTile points={points} />
      </View>
      <RewardStrip newBuddy={newBuddy} district={district} points={points} />
      <Button label={t('common.done')} variant="orange" size="lg" style={{ minHeight: DONE_HEIGHT }} onPress={onDone} />
      <TextLink tone="light" label={t('wallet.seeRanks')} onPress={onSeeRanks} />
    </View>
  );
}

/** A minHeight override: a plain height loses to the one Button sets per size. */
const DONE_HEIGHT = 58;
const EMBLEM = 26;
/** Design: Fredoka 44 for the "+N" on both tiles. */
const VALUE_TEXT = { ...type.coins, fontSize: 44, lineHeight: 48 };

type Look = { bg: string; shadow: string; fg: string; soft: string };

const COINS_LOOK: Look = { bg: colors.orange, shadow: colors.orangeShadow, fg: colors.text, soft: colors.text };
const POINTS_LOOK: Look = { bg: colors.primary, shadow: colors.primaryShadow, fg: colors.inverse, soft: colors.onNightMuted };
/** A game that added no points: white and quiet, so it never reads as a win. */
const NO_POINTS_LOOK: Look = { bg: colors.card, shadow: colors.line, fg: colors.muted, soft: colors.body };

function CoinsTile({ coins }: { coins: number }) {
  return (
    <Tile
      look={COINS_LOOK}
      label={t('wallet.coins')}
      value={`+${coins}`}
      accessibilityLabel={t('activity.plusCoins', { count: coins })}
      emblem={
        <CoinDrop>
          <PaleCoin />
        </CoinDrop>
      }
    />
  );
}

function PointsTile({ points }: { points: SpotPoints }) {
  const shown = pointsTileText(points);
  const look = points.kind === 'earned' ? POINTS_LOOK : NO_POINTS_LOOK;
  return (
    <Tile
      look={look}
      label={t('rewards.spotPoints')}
      value={shown.value}
      note={shown.note}
      accessibilityLabel={shown.spoken}
      emblem={
        // The star lands just after the coin (design: cpCoin, .15 s later).
        <CoinDrop delay={150}>
          <Icon name="star" size={EMBLEM} color={points.kind === 'earned' ? colors.mint : colors.outline} />
        </CoinDrop>
      }
    />
  );
}

function pointsTileText(points: SpotPoints): { value: string; note?: string; spoken: string } {
  switch (points.kind) {
    case 'earned':
      return { value: `+${points.total}`, spoken: t('rewards.plusSpotPoints', { count: points.total }) };
    case 'none':
      return { value: '+0', note: points.reason, spoken: t('rewards.noSpotPoints', { reason: points.reason }) };
    case 'counting':
      return { value: '…', note: t('rewards.adding'), spoken: t('rewards.addingA11y') };
  }
}

type TileProps = {
  look: Look;
  label: string;
  value: string;
  note?: string;
  accessibilityLabel: string;
  emblem: ReactNode;
};

function Tile({ look, label, value, note, accessibilityLabel, emblem }: TileProps) {
  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel}
      style={{
        flex: 1,
        borderRadius: radius.card,
        borderCurve: 'continuous',
        backgroundColor: look.bg,
        boxShadow: chunky(5, look.shadow),
        padding: space.lg,
        gap: space.tight,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: EMBLEM }}>
        <Text style={[type.label, { color: look.fg }]}>{label}</Text>
        <View aria-hidden>{emblem}</View>
      </View>
      <Text style={[VALUE_TEXT, { color: look.fg, fontVariant: ['tabular-nums'] }]}>{value}</Text>
      {note ? <Text style={[type.caption, { fontFamily: type.chip.fontFamily, color: look.soft }]}>{note}</Text> : null}
    </View>
  );
}

/** The design's lighter coin, so it shows on the orange tile. */
function PaleCoin() {
  return (
    <View
      style={{
        width: EMBLEM,
        height: EMBLEM,
        borderRadius: EMBLEM / 2,
        backgroundColor: colors.orangeLight,
        boxShadow: insetShade(-3, -4, colors.orangeDeep),
      }}
    />
  );
}

type StripProps = { newBuddy?: string; district?: string; points: SpotPoints };

/** "New buddy: Lena · Sendling +15". Hidden when there is neither. */
function RewardStrip({ newBuddy, district, points }: StripProps) {
  const districtPoints = points.kind === 'earned' && district ? points.total : undefined;
  if (!newBuddy && districtPoints === undefined) return null;
  return (
    <SlideIn
      distance={14}
      delay={250}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: space.md,
        borderRadius: radius.lg,
        borderCurve: 'continuous',
        backgroundColor: colors.mintSoft,
        paddingVertical: space.md,
        paddingHorizontal: space.lg,
      }}
    >
      {newBuddy ? (
        <Text style={[type.label, { color: colors.tealDeep, flexShrink: 1 }]} numberOfLines={1}>
          {t('activity.newBuddy', { name: newBuddy })}
        </Text>
      ) : null}
      {districtPoints !== undefined ? (
        <Text
          accessibilityLabel={t('rewards.districtA11y', { count: districtPoints, district: district ?? '' })}
          style={[type.label, { color: colors.tealDeep, marginLeft: 'auto', fontVariant: ['tabular-nums'] }]}
        >
          {district} +{districtPoints}
        </Text>
      ) : null}
    </SlideIn>
  );
}
