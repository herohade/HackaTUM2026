// Design "10 Home" (Home.dc.html): greeting, bell and coins; sport cards; your home spot; this week's quests.
// The map moved to (tabs)/map.tsx.
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';

import { AccountGate } from '@/components/auth/account-gate';
import { ActivePlayCard } from '@/components/home-notifications/active-play-card';
import { Toast } from '@/components/banner';
import { HomeHeader } from '@/components/home-notifications/home-header';
import { HomeSpotCard } from '@/components/home-notifications/home-spot-card';
import { OsmCredit } from '@/components/match-result-dispute/osm-credit';
import { PlannedMatchesRow } from '@/components/home-notifications/planned-matches-row';
import { QuestList } from '@/components/home-notifications/quest-list';
import { SportCards } from '@/components/home-notifications/sport-cards';
import { Screen } from '@/components/screen';
import { TAB_BAR_HEIGHT, useTabBarInset } from '@/components/tab-bar';
import { useT } from '@/features/i18n';
import { colors, type } from '@/theme/tokens';

/** Guests go to Welcome: the app opens there until you log in or pick "Just look at the map first". */
export default function HomeTab() {
  return (
    <AccountGate>
      <HomeScreen />
    </AccountGate>
  );
}

function HomeScreen() {
  const t = useT();
  const tabBarInset = useTabBarInset();
  const [message, setMessage] = useState<string | null>(null);
  const hideMessage = useCallback(() => setMessage(null), []);

  return (
    <View style={{ flex: 1 }}>
      <Screen scroll bottomInset={tabBarInset}>
        <HomeHeader />
        <Text accessibilityRole="header" style={[type.title, { color: colors.text }]}>
          {t('home.question')}
        </Text>
        <SportCards />
        <ActivePlayCard onMessage={setMessage} />
        <HomeSpotCard onMessage={setMessage} />
        <QuestList />
        <PlannedMatchesRow />
        <OsmCredit />
      </Screen>
      {message ? <Toast message={message} onHide={hideMessage} duration={4000} bottom={TAB_BAR_HEIGHT} /> : null}
    </View>
  );
}
