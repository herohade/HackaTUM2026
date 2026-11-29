import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { tap } from '@/components/tap';
import { useCourtsById, useHomeSpotChoices } from '@/components/ranks-profile/use-ranks';
import { spotName } from '@/features/courts/format';
import { MAP_CREDIT } from '@/features/courts/osm';
import { useT } from '@/features/i18n';
import { colors, radius, space, touch, type } from '@/theme/tokens';

type Props = {
  current?: string;
  onPick: (courtId: string) => void;
  onCancel: () => void;
};

/** Pick your home spot from the courts you joined or checked in at. */
export function HomeSpotCard({ current, onPick, onCancel }: Props) {
  const t = useT();
  const choices = useHomeSpotChoices();
  const courts = useCourtsById();
  const known = choices.flatMap((id) => {
    const court = courts.get(id);
    return court ? [{ id, name: spotName(court) }] : [];
  });

  return (
    <Card elevation="high" style={{ borderRadius: radius.xl, gap: space.md }}>
      <Text accessibilityRole="header" style={[type.section, { color: colors.text }]}>
        {t('profile.yourHomeSpot')}
      </Text>
      {known.length === 0 ? (
        <>
          <Text style={[type.body, { color: colors.body }]}>
            {t('profile.homeSpotEmpty')}
          </Text>
          <Button label={t('nav.openMap')} variant="primary" size="sm" onPress={() => router.navigate('/map')} />
        </>
      ) : (
        <View accessibilityRole="radiogroup" style={{ gap: space.sm }}>
          {known.map((spot) => (
            <SpotChoice key={spot.id} name={spot.name} selected={spot.id === current} onPress={() => onPick(spot.id)} />
          ))}
        </View>
      )}
      <Button label={t('common.cancel')} variant="ghost" size="sm" onPress={onCancel} />
      <Text style={[type.caption, { color: colors.muted }]}>{t('credits.spotNames')} {MAP_CREDIT}</Text>
    </Card>
  );
}

function SpotChoice({ name, selected, onPress }: { name: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      aria-checked={selected}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({
        minHeight: touch,
        paddingVertical: space.sm,
        paddingHorizontal: space.cozy,
        borderRadius: radius.sm,
        borderCurve: 'continuous',
        borderWidth: 2,
        borderColor: selected ? colors.primary : colors.line,
        backgroundColor: selected || pressed ? colors.primarySoft : colors.card,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
      })}
    >
      <Text style={[type.label, { flex: 1, color: colors.text }]} numberOfLines={2}>
        {name}
      </Text>
      {selected ? <Icon name="check" size={20} color={colors.primaryDeep} /> : null}
    </Pressable>
  );
}
