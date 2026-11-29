import { Pressable, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { tap } from '@/components/tap';
import type { User } from '@/features/community/types';
import { scoreUnit, type ScoreFormat } from '@/features/games/format';
import type { Sides } from '@/features/games/match-result';
import { t } from '@/features/i18n';
import { colors, radius, space, touch, type } from '@/theme/tokens';

export type Side = keyof Sides;

type Steppers = {
  onStep: (side: Side, by: 1 | -1) => void;
  /** Sets needed to win, or the points cap; "+" stops there. */
  max: number;
};

type Props = {
  me: User;
  them: User;
  /** Missing for a friendly game: no score was kept. */
  score?: Sides;
  /** Shown while entering a score. */
  steppers?: Steppers;
  /** Sets, goals or points (features/games/format.ts). */
  format: ScoreFormat;
};

/** Stepper colours: purple for you, teal for the other player. */
const STEPPER_LOOK: Record<Side, Record<'minus' | 'plus', { bg: string; fg: string }>> = {
  mine: { minus: { bg: colors.primarySoft, fg: colors.primaryText }, plus: { bg: colors.primary, fg: colors.inverse } },
  theirs: { minus: { bg: colors.mintSoft, fg: colors.tealDeep }, plus: { bg: colors.teal, fg: colors.onTeal } },
};

const AVATAR = 54;
/** Moves the colon down beside the digits (design: margin-top 60). */
const COLON_DROP = 60;

/** "You 2 : 1 Lena", with − and + under each score while entering it. */
export function ScoreCard({ me, them, score, steppers, format }: Props) {
  return (
    <Card
      elevation="high"
      style={{
        borderRadius: radius.panel,
        paddingVertical: space.gutter,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 0,
      }}
    >
      <PlayerScore user={me} name={t('common.you')} side="mine" sets={score?.mine} steppers={steppers} format={format} />
      {score ? (
        <Text aria-hidden style={[type.hero, { color: colors.outline, marginTop: COLON_DROP }]}>
          :
        </Text>
      ) : null}
      <PlayerScore user={them} name={them.name} side="theirs" sets={score?.theirs} steppers={steppers} format={format} />
    </Card>
  );
}

type PlayerScoreProps = { user: User; name: string; side: Side; sets?: number; steppers?: Steppers; format: ScoreFormat };

function PlayerScore({ user, name, side, sets, steppers, format }: PlayerScoreProps) {
  const forWhom = side === 'mine' ? t('score.forYou') : name;
  const one = scoreUnit(format, 1).replace(/^1 /, '');
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: space.sm }}>
      <Avatar name={user.name} id={user.id} size={AVATAR} />
      <Text style={[type.label, { color: colors.text }]}>{name}</Text>
      {sets === undefined ? null : (
        <Text
          accessibilityLabel={`${name}: ${scoreUnit(format, sets)}`}
          accessibilityLiveRegion="polite"
          style={[type.score, { color: colors.text, fontVariant: ['tabular-nums'] }]}
        >
          {sets}
        </Text>
      )}
      {steppers && sets !== undefined ? (
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <StepButton
            icon="minus"
            look={STEPPER_LOOK[side].minus}
            label={t('score.less', { unit: one, who: forWhom })}
            disabled={sets <= 0}
            onPress={() => steppers.onStep(side, -1)}
          />
          <StepButton
            icon="plus"
            look={STEPPER_LOOK[side].plus}
            label={t('score.more', { unit: one, who: forWhom })}
            disabled={sets >= steppers.max}
            onPress={() => steppers.onStep(side, 1)}
          />
        </View>
      ) : null}
    </View>
  );
}

type StepButtonProps = {
  icon: 'minus' | 'plus';
  look: { bg: string; fg: string };
  label: string;
  disabled: boolean;
  onPress: () => void;
};

function StepButton({ icon, look, label, disabled, onPress }: StepButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({
        width: touch,
        height: touch,
        borderRadius: radius.sm,
        borderCurve: 'continuous',
        backgroundColor: look.bg,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.45 : 1,
        transform: [{ scale: pressed ? 0.94 : 1 }],
      })}
    >
      <Icon name={icon} size={22} color={look.fg} />
    </Pressable>
  );
}
