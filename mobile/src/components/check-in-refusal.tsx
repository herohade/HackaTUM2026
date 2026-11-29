import { View } from 'react-native';

import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { checkInRefusalText, type CheckInRefusal } from '@/features/games/check-in-flow';
import { useT } from '@/features/i18n';
import { space } from '@/theme/tokens';

type Props = {
  refusal: CheckInRefusal;
  /** Testing only: shown in development builds, because demos rarely happen at a spot. */
  onCheckInAnyway: () => void;
  /** Shown when location is off, where the screen can't open "Location is off" (a form sheet). */
  onTurnOnLocation?: () => void;
};

/** Why a check-in didn't happen, inside the map sheet and the spot's page. */
export function CheckInRefusalNotice({ refusal, onCheckInAnyway, onTurnOnLocation }: Props) {
  const t = useT();
  return (
    <View style={{ gap: space.sm }}>
      <Banner tone="orange" icon={refusal.kind === 'locating' ? 'clock' : 'pin-off'} text={checkInRefusalText(refusal)} />
      {refusal.kind === 'turn-on-location' && onTurnOnLocation ? (
        <Button label={t('checkIn.turnOn')} size="sm" onPress={onTurnOnLocation} />
      ) : null}
      {/* Also while locating: indoors a phone can wait minutes for a first fix, and the bypass needs no position. */}
      {__DEV__ ? (
        <Button label="Check in anyway (testing)" variant="outline" size="sm" onPress={onCheckInAnyway} />
      ) : null}
    </View>
  );
}
