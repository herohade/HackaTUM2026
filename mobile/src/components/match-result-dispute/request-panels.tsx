/**
 * The bottom of "12 Buddy found" (Match.dc.html:103-129), one panel per phase:
 * the countdown with "Accept and play", "You're on!", or "No worries".
 */
import { Text, View } from 'react-native';

import { Button } from '@/components/button';
import { PopIn } from '@/components/motion';
import { ProgressBar } from '@/components/progress-bar';
import { TextLink } from '@/components/welcome-offline/text-link';
import { acceptedLine, countdownLabel, isHurry } from '@/features/games/match-request';
import { t } from '@/features/i18n';
import { colors, radius, space, type } from '@/theme/tokens';

/** The design's big buttons on this screen are 62 tall (Match.dc.html). */
const BIG_BUTTON = { minHeight: 62 } as const;
/** Panel lines and "Accept and play": Fredoka 21. */
const PANEL_TEXT = { fontSize: 21, lineHeight: 26 } as const;
/** The time beside the bar is right-aligned in a fixed width, so the bar doesn't jump as digits change. */
const TIME_WIDTH = 54;
const BAR_HEIGHT = 16;

type CountdownProps = {
  secondsLeft: number;
  /** 1 when the request arrived, 0 when it closes. */
  fraction: number;
  totalSeconds: number;
  onAccept: () => void;
  onDecline: () => void;
};

/** Waiting: the 20-second bar and its time, "Accept and play" and "Not now". */
export function RequestCountdown({ secondsLeft, fraction, totalSeconds, onAccept, onDecline }: CountdownProps) {
  const color = isHurry(secondsLeft) ? colors.orange : colors.mint;
  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <View style={{ flex: 1 }}>
          <ProgressBar
            value={fraction}
            height={BAR_HEIGHT}
            fill={color}
            track={colors.nightSunken}
            accessibilityLabel={t('request.timeLeft')}
            accessibilityValue={{ min: 0, max: totalSeconds, now: Math.ceil(secondsLeft) }}
          />
        </View>
        {/* The progress bar carries the spoken value; this number would be read every tick. */}
        <Text aria-hidden style={[type.headingLarge, { width: TIME_WIDTH, textAlign: 'right', color, fontVariant: ['tabular-nums'] }]}>
          {countdownLabel(secondsLeft)}
        </Text>
      </View>
      <Button label={t('request.acceptPlay')} variant="orange" size="lg" onPress={onAccept} style={BIG_BUTTON} labelStyle={PANEL_TEXT} />
      <Button label={t('request.notNow')} variant="outlineNight" size="md" onPress={onDecline} style={{ minHeight: 50 }} />
    </View>
  );
}

type AcceptedProps = {
  buddyName: string;
  /** Undefined when the court isn't in the loaded map data. */
  spotName?: string;
  onStart: () => void;
};

/** Accepted: where to go, and the way into Game on. */
export function RequestAccepted({ buddyName, spotName, onStart }: AcceptedProps) {
  return (
    <PopIn style={{ gap: space.md }}>
      <PanelLine tone="mint" text={acceptedLine(buddyName, spotName)} />
      <Button label={t('request.start')} variant="white" size="lg" onPress={onStart} style={BIG_BUTTON} />
    </PopIn>
  );
}

/** Declined or expired: another try, or home. */
export function RequestClosed({ onFindAnother, onHome }: { onFindAnother: () => void; onHome: () => void }) {
  return (
    <PopIn style={{ gap: space.md }}>
      <PanelLine tone="night" text={t('request.noWorries')} />
      <Button label={t('request.findAnother')} variant="orange" size="lg" onPress={onFindAnother} style={BIG_BUTTON} />
      <TextLink tone="night" label={t('nav.backHome')} onPress={onHome} />
    </PopIn>
  );
}

const PANEL_LOOKS = {
  mint: { backgroundColor: colors.mint, color: colors.onTeal },
  night: { backgroundColor: colors.nightRaised, color: colors.inverse },
} as const;

/** One centred line in a rounded panel; announced, because it replaces the countdown without a tap. */
function PanelLine({ tone, text }: { tone: keyof typeof PANEL_LOOKS; text: string }) {
  const look = PANEL_LOOKS[tone];
  return (
    <View
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={{
        borderRadius: radius.xxl,
        backgroundColor: look.backgroundColor,
        paddingVertical: space.lg,
        paddingHorizontal: space.roomy,
      }}
    >
      <Text style={[type.heading, PANEL_TEXT, { color: look.color, textAlign: 'center' }]}>{text}</Text>
    </View>
  );
}
