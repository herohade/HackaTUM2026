/**
 * Home's way back into a game (design "10 Home" has no such card; it exists
 * because the app can be closed mid-game). A running game or a score to
 * confirm comes first; otherwise a buddy request you can still answer, for
 * when it didn't open by itself ("Match requests" off, or missed).
 */
import { Text, View } from 'react-native';

import { Ball, Basketball } from '@/components/art';
import { Button } from '@/components/button';
import { RequestCard } from '@/components/home-notifications/request-card';
import { Bounce, BounceShadow, PopIn } from '@/components/motion';
import { openResumeTarget, useResumeTarget } from '@/components/use-resume-game';
import { useNow } from '@/features/community/store';
import { spotName } from '@/features/courts/format';
import type { Court } from '@/features/courts/osm';
import { useCourt } from '@/features/courts/use-courts';
import type { BuddyRequest } from '@/features/games/requests';
import type { ResumeTarget } from '@/features/games/resume';
import { usePendingRequests } from '@/features/games/store';
import { timeAgo } from '@/features/home/home-feed';
import { t } from '@/features/i18n';
import { chunky, colors, radius, space, type } from '@/theme/tokens';

const ART_SIZE = 56;
const BALL_SIZE = 22;
/** The design's card buttons are a little taller than Button's `sm`. */
const CTA_HEIGHT = 46;

type Props = {
  /** Toast text when a request closed before the answer got through. */
  onMessage: (text: string) => void;
};

export function ActivePlayCard({ onMessage }: Props) {
  const target = useResumeTarget();
  const request = newestArrived(usePendingRequests());
  if (target) return <ResumeCard target={target} />;
  if (request) return <PendingRequest request={request} onMessage={onMessage} />;
  return null;
}

/** Requests found by your own check-in open on that screen; only the ones that came in by themselves belong here. */
function newestArrived(requests: readonly BuddyRequest[]): BuddyRequest | undefined {
  let newest: BuddyRequest | undefined;
  for (const r of requests) {
    if (r.origin === 'arrived' && (!newest || r.createdAt > newest.createdAt)) newest = r;
  }
  return newest;
}

function PendingRequest({ request, onMessage }: { request: BuddyRequest } & Props) {
  const court = useCourt(request.courtId);
  // usePendingRequests drops it on expiry; this clock keeps its "18 s left" counting.
  const now = useNow(1000);
  return (
    <PopIn key={request.id} from={0.9} overshoot={1.03}>
      <RequestCard request={request} court={court} now={now} onMessage={onMessage} />
    </PopIn>
  );
}

type ResumeText = { eyebrow: string; title: string; subtitle: string; cta: string; hint: string };

/** Pure: the words on the card. `spot` is undefined when the court left the map data. */
function resumeText(target: ResumeTarget, spot: string | undefined, now: number): ResumeText {
  const name = target.opponentName;
  if (target.screen === 'game') {
    return {
      eyebrow: t('resume.gameOn'),
      title: t('resume.gameOnWith', { name }),
      subtitle: placeAndWhen(spot, t('resume.started', { ago: timeAgo(target.since, now) })),
      cta: t('resume.backToGame'),
      hint: t('resume.backToGameHint'),
    };
  }
  return {
    eyebrow: t('resume.scoreToConfirm'),
    title: t('resume.enteredScore', { name }),
    subtitle: placeAndWhen(spot, t('resume.entered', { ago: timeAgo(target.since, now) })),
    cta: t('resume.confirmIt'),
    hint: t('resume.confirmItHint', { name }),
  };
}

/** "Westpark tables · started 12 min ago", or "Started 12 min ago" without a spot name. */
function placeAndWhen(spot: string | undefined, when: string): string {
  if (spot) return `${spot} · ${when}`;
  return `${when.charAt(0).toUpperCase()}${when.slice(1)}`;
}

function ResumeCard({ target }: { target: ResumeTarget }) {
  const court = useCourt(target.courtId);
  // "Started 12 min ago" moves on by the minute.
  const now = useNow(30_000);
  const text = resumeText(target, court ? spotName(court) : undefined, now);

  return (
    <PopIn key={`${target.screen}:${target.gameId}`} from={0.9} overshoot={1.03}>
      <View
        style={{
          backgroundColor: colors.orange,
          borderRadius: radius.card,
          borderCurve: 'continuous',
          paddingVertical: space.lg,
          paddingHorizontal: space.roomy,
          gap: space.md,
          boxShadow: chunky(6, colors.orangeShadow),
        }}
      >
        <View accessible style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <BouncingBall court={court} />
          <View style={{ flex: 1, gap: space.xxs }}>
            {/* colors.text, not onOrangeSoft: that brown is for the pale orangeSoft and misses AA (4.3:1) on orange. */}
            <Text style={[type.eyebrow, { color: colors.text }]}>{text.eyebrow}</Text>
            <Text accessibilityRole="header" numberOfLines={2} style={[type.heading, { color: colors.text }]}>
              {text.title}
            </Text>
            <Text numberOfLines={2} style={[type.caption, { color: colors.text }]}>
              {text.subtitle}
            </Text>
          </View>
        </View>
        <Button
          label={text.cta}
          variant="primary"
          size="sm"
          accessibilityHint={text.hint}
          onPress={() => openResumeTarget(target)}
          style={{ minHeight: CTA_HEIGHT, borderRadius: radius.md }}
        />
      </View>
    </PopIn>
  );
}

/** The game's own ball, still in play. Decorative; stands still with reduced motion. */
function BouncingBall({ court }: { court: Court | undefined }) {
  return (
    <View
      aria-hidden
      style={{
        width: ART_SIZE,
        height: ART_SIZE,
        borderRadius: radius.lg,
        borderCurve: 'continuous',
        backgroundColor: colors.orangeLight,
        alignItems: 'center',
        justifyContent: 'flex-end',
        paddingBottom: space.sm,
        overflow: 'hidden',
      }}
    >
      <Bounce height={16} duration={1400} style={{ zIndex: 1 }}>
        {court?.sport === 'basketball' ? <Basketball size={BALL_SIZE} /> : <Ball size={BALL_SIZE} />}
      </Bounce>
      <BounceShadow
        duration={1400}
        style={{ width: BALL_SIZE, height: 4, borderRadius: 2, marginTop: space.xxs, backgroundColor: colors.orangeShadow }}
      />
    </View>
  );
}
