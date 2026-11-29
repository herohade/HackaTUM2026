import type { ReactNode } from 'react';

import { Avatar } from '@/components/avatar';
import { IconTile } from '@/components/home-notifications/icon-tile';
import { ListRow } from '@/components/home-notifications/list-row';
import { openFeedTarget } from '@/components/home-notifications/open-feed-target';
import { RequestCard } from '@/components/home-notifications/request-card';
import { coinsForGame, type CoinEntry } from '@/features/coins/ledger';
import type { User } from '@/features/community/types';
import type { Court } from '@/features/courts/osm';
import { opponentOf } from '@/features/games/results';
import { useGame, useRequest } from '@/features/games/store';
import {
  checkInText,
  openHourText,
  pastRequestText,
  questDoneText,
  resultConfirmedText,
  resultDisputedText,
  spotTakenText,
  weeklyRecapText,
  type FeedText,
} from '@/features/home/home-feed';
import { useT } from '@/features/i18n';
import type { FeedItem } from '@/features/notifications/feed';
import { markRead } from '@/features/notifications/store';
import { ME_ID } from '@/features/profile/store';

const AVATAR_SIZE = 44;

type ItemOf<K extends FeedItem['kind']> = Extract<FeedItem, { kind: K }>;

type Context = {
  now: number;
  courtOf: (id: string) => Court | undefined;
  /** Your coin entries, for "35 coins added". */
  ledger: CoinEntry[];
  onMessage: (text: string) => void;
};

/** One notification, drawn the way its kind needs (texts from features/home/home-feed.ts). */
export function FeedEntry({ item, ...ctx }: { item: FeedItem } & Context) {
  const { now, courtOf } = ctx;
  switch (item.kind) {
    case 'match-request':
      return <RequestEntry item={item} {...ctx} />;
    case 'result-confirmed':
      return <ResultConfirmedEntry item={item} {...ctx} />;
    case 'result-disputed':
      return <ResultDisputedEntry item={item} {...ctx} />;
    case 'check-in':
      return (
        <TextEntry
          item={item}
          text={checkInText(item.who, courtOf(item.courtId), item.courtId, item.at, now)}
          leading={<PersonAvatar user={item.who} />}
        />
      );
    case 'open-hour':
      return (
        <TextEntry
          item={item}
          text={openHourText(courtOf(item.courtId), item.courtId, item.startsAt, item.at, now)}
          leading={<IconTile icon="clock" tone="orange" />}
        />
      );
    case 'quest-done':
      return <TextEntry item={item} text={questDoneText(item.questId, item.coins)} leading={<IconTile icon="check" tone="mint" />} />;
    case 'spot-taken':
      return (
        <TextEntry
          item={item}
          text={spotTakenText(courtOf(item.courtId), item.courtId, item.to, item.from)}
          leading={<IconTile icon="flag" tone="coral" />}
        />
      );
    case 'weekly-recap':
      return <TextEntry item={item} text={weeklyRecapText(item.weekStart, item.at, now)} leading={<IconTile icon="recap" tone="primary" />} />;
    default:
      return unknownKind(item);
  }
}

/** A new feed kind without a row: a type error here, and skipped (not a crash) if one slips through. */
function unknownKind(item: never): null {
  if (__DEV__) console.error('Notification kind without a row:', item);
  return null;
}

/** A request you can still answer is the big purple card; afterwards it's a normal row. */
function RequestEntry({ item, now, courtOf, onMessage }: { item: ItemOf<'match-request'> } & Context) {
  // Ticks every second so the card's "N s left" counts down and it turns into a row when time runs out.
  const { request, status, now: tick } = useRequest(item.requestId, 1000);
  if (request && status === 'pending') {
    return <RequestCard request={request} court={courtOf(request.courtId)} now={tick} onMessage={onMessage} />;
  }
  const leading = request ? <PersonAvatar user={request.from} /> : <IconTile icon="users" tone="primary" />;
  return <TextEntry item={item} text={pastRequestText(request, status, item.at, now)} leading={leading} />;
}

function ResultConfirmedEntry({ item, now, ledger }: { item: ItemOf<'result-confirmed'> } & Context) {
  const { game } = useGame(item.gameId);
  const text = resultConfirmedText(game, item.gameId, ME_ID, coinsForGame(ledger, item.gameId), item.at, now);
  const leading = game ? <PersonAvatar user={opponentOf(game, ME_ID)} /> : <IconTile icon="check" tone="mint" />;
  return <TextEntry item={item} text={text} leading={leading} />;
}

function ResultDisputedEntry({ item, now }: { item: ItemOf<'result-disputed'> } & Context) {
  const { game } = useGame(item.gameId);
  const text = resultDisputedText(game, item.gameId, ME_ID, item.at, now);
  const leading = game ? <PersonAvatar user={opponentOf(game, ME_ID)} /> : <IconTile icon="flag" tone="coral" />;
  return <TextEntry item={item} text={text} leading={leading} />;
}

/** A white row. Tapping marks it read and opens what it's about. */
function TextEntry({ item, text, leading }: { item: FeedItem; text: FeedText; leading: ReactNode }) {
  const t = useT();
  const { target } = text;
  const pressable = target !== undefined || !item.read;
  const open = () => {
    markRead(item.id);
    if (target) openFeedTarget(target);
  };
  return (
    <ListRow
      leading={leading}
      title={text.title}
      subtitle={text.subtitle}
      unread={!item.read}
      onPress={pressable ? open : undefined}
      accessibilityHint={target ? undefined : t('feed.marksRead')}
    />
  );
}

function PersonAvatar({ user }: { user: User }) {
  return <Avatar name={user.name} id={user.id} size={AVATAR_SIZE} />;
}
