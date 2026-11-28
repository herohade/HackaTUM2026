import { Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { PopIn } from '@/components/motion';
import { ProgressBar } from '@/components/progress-bar';
import { countdownLabel, isHurry } from '@/features/games/match-request';
import { colors, fonts, space, type } from '@/theme/tokens';

/** The design's big buttons on this screen are 62 tall (Match.dc.html). */
const BIG_BUTTON = { minHeight: 62 } as const;
/** Panel titles: Fredoka 21. */
const PANEL_TITLE = { fontSize: 21, lineHeight: 26 } as const;

/** The white circle with the tick on "You're on!". */
const CHECK_CIRCLE = 48;

type CountdownProps = {
  secondsLeft: number;
  /** 1 when the request arrived, 0 when it closes. */
  fraction: number;
  totalSeconds: number;
  onAccept: () => void;
  onDecline: () => void;
};

/** Waiting: the 20-second countdown, "Accept and play" and "Not now". */
export function RequestCountdown({ secondsLeft, fraction, totalSeconds, onAccept, onDecline }: CountdownProps) {
  const color = isHurry(secondsLeft) ? colors.orange : colors.mint;
  return (
    <View style={{ gap: space.lg }}>
      <Card tone="night" style={{ paddingHorizontal: space.roomy }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md }}>
          {/* flex: 1, not flexShrink: in this baseline row Android measured the label too narrow and dropped "out". */}
          <Text style={[type.label, { color: colors.inverse, flex: 1 }]}>Accept before time runs out</Text>
          {/* The progress bar below carries the spoken value; this number would be read every tick. */}
          <Text
            aria-hidden
            style={[type.headingLarge, { color, fontVariant: ['tabular-nums'] }]}
          >
            {countdownLabel(secondsLeft)}
          </Text>
        </View>
        <ProgressBar
          value={fraction}
          height={16}
          fill={color}
          track={colors.nightSunken}
          accessibilityLabel="Time left to accept"
          accessibilityValue={{ min: 0, max: totalSeconds, now: Math.ceil(secondsLeft) }}
        />
      </Card>
      <Button label="Accept and play" variant="orange" size="lg" onPress={onAccept} style={BIG_BUTTON} labelStyle={{ fontSize: 21, lineHeight: 26 }} />
      <Button label="Not now" variant="outlineNight" size="md" onPress={onDecline} style={{ minHeight: 50 }} />
    </View>
  );
}

/** Accepted: "You're on!" and the way to the result screen. */
export function RequestAccepted({ buddyName, onStart }: { buddyName: string; onStart: () => void }) {
  return (
    <PopIn style={{ gap: space.lg }}>
      <Card tone="mint" style={{ flexDirection: 'row', alignItems: 'center', gap: space.cozy, padding: space.roomy }}>
        <View
          aria-hidden
          style={{
            width: CHECK_CIRCLE,
            height: CHECK_CIRCLE,
            borderRadius: CHECK_CIRCLE / 2,
            backgroundColor: colors.card,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name="check" size={26} color={colors.tealDeep} strokeWidth={3} />
        </View>
        <View accessible accessibilityRole="alert" style={{ flex: 1, gap: space.xxs }}>
          <Text style={[type.heading, PANEL_TITLE, { color: colors.onTeal }]}>{"You're on!"}</Text>
          <Text style={[type.chip, { fontFamily: fonts.bodyBold, color: colors.onTeal }]}>Walk over to {buddyName} and say Servus.</Text>
        </View>
      </Card>
      <Button label="Start the game" variant="white" size="lg" onPress={onStart} style={BIG_BUTTON} />
    </PopIn>
  );
}

/** Declined or expired: "No worries" and another try. */
export function RequestClosed({ buddyName, onFindAnother }: { buddyName: string; onFindAnother: () => void }) {
  return (
    <PopIn style={{ gap: space.lg }}>
      <Card tone="night" style={{ alignItems: 'center', gap: space.xs, padding: space.roomy }}>
        <View accessible accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ alignItems: 'center', gap: space.xs }}>
          <Text style={[type.heading, PANEL_TITLE, { color: colors.inverse }]}>No worries</Text>
          <Text style={[type.body, { fontSize: type.label.fontSize, color: colors.onNightMuted, textAlign: 'center' }]}>
            The request has closed. {buddyName} will be matched with someone else.
          </Text>
        </View>
      </Card>
      <Button label="Find another buddy" variant="orange" size="lg" onPress={onFindAnother} style={BIG_BUTTON} />
    </PopIn>
  );
}
