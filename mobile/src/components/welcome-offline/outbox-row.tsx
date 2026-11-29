import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Spin } from '@/components/motion';
import { spotName, formatTime } from '@/features/courts/format';
import { useCourt } from '@/features/courts/use-courts';
import { useT } from '@/features/i18n';
import type { OutboxItem } from '@/features/network/welcome-outbox';
import { colors, fonts, radius, shadow, space, type } from '@/theme/tokens';

/** Sizes from Offline.dc.html: the icon tile and the sending spinner. */
const TILE_SIZE = 44;
const SPINNER_SIZE = 20;

/** One "saved, waiting to send" row on the offline screen. */
export function OutboxRow({ item }: { item: OutboxItem }) {
  if (item.kind === 'check-in') return <CheckInRow courtId={item.courtId} at={item.at} />;
  return <ResultRow opponent={item.opponent.name} mine={item.mine} theirs={item.theirs} />;
}

function CheckInRow({ courtId, at }: { courtId: string; at: number }) {
  const t = useT();
  const court = useCourt(courtId);
  const title = court ? t('outbox.checkInAt', { spot: spotName(court) }) : t('outbox.checkIn');
  const tile = (
    <Tile background={colors.primarySoft}>
      <Icon name="pin" size={22} color={colors.primaryDeep} />
    </Tile>
  );
  return <Row tile={tile} title={title} detail={`${formatTime(at)} · ${t('outbox.waiting')}`} />;
}

function ResultRow({ opponent, mine, theirs }: { opponent: string; mine: number; theirs: number }) {
  const t = useT();
  const tile = (
    <Tile background={colors.orangeSoft}>
      <Text style={{ fontFamily: fonts.heading, fontSize: type.label.fontSize, color: colors.onOrangeSoft }}>{`${mine}:${theirs}`}</Text>
    </Tile>
  );
  const title = t('outbox.result', { name: opponent });
  return (
    <Row
      tile={tile}
      title={title}
      spokenTitle={t('outbox.resultA11y', { title, mine, theirs })}
      detail={t('outbox.resultDetail', { name: opponent })}
    />
  );
}

type RowProps = { tile: ReactNode; title: string; spokenTitle?: string; detail: string };

function Row({ tile, title, spokenTitle, detail }: RowProps) {
  return (
    <View
      accessible
      accessibilityLabel={`${spokenTitle ?? title}. ${detail}`}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        borderRadius: radius.lg,
        borderCurve: 'continuous',
        backgroundColor: colors.card,
        paddingVertical: space.md,
        paddingHorizontal: space.cozy,
        boxShadow: shadow.card,
      }}
    >
      {tile}
      <View style={{ flex: 1 }}>
        <Text style={[type.label, { color: colors.text }]}>{title}</Text>
        <Text style={[type.caption, { color: colors.muted }]}>{detail}</Text>
      </View>
      <Spinner />
    </View>
  );
}

function Tile({ background, children }: { background: string; children: ReactNode }) {
  return (
    <View
      style={{
        width: TILE_SIZE,
        height: TILE_SIZE,
        borderRadius: radius.sm,
        borderCurve: 'continuous',
        backgroundColor: background,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {children}
    </View>
  );
}

/** "Still trying to send": a ring with one coloured quarter, turning once a second. */
function Spinner() {
  return (
    <Spin duration={1000}>
      <View
        style={{
          width: SPINNER_SIZE,
          height: SPINNER_SIZE,
          borderRadius: SPINNER_SIZE / 2,
          borderWidth: 3,
          borderColor: colors.track,
          borderTopColor: colors.primary,
        }}
      />
    </Spin>
  );
}
