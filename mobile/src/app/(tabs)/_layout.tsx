import { Redirect } from 'expo-router';
import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import type { ViewStyle } from 'react-native';

import { TabBar, TabButton } from '@/components/tab-bar';
import { useMyCheckIn } from '@/features/community/store';
import { useProfile } from '@/features/profile/store';

/**
 * TabSlot's container defaults to `flexShrink: 0` with an auto basis
 * (expo-router/build/ui/TabSlot.js), so on react-native-web a tab screen grew
 * to its content's height: the page scrolled instead of the screen, the
 * floating tab bar scrolled away, and the map's web list rendered every row.
 * Sizing it from the space left over keeps each tab screen exactly the window.
 */
const TAB_SLOT_STYLE: ViewStyle = { flexShrink: 1, flexBasis: 0 };

/** Play / Map / Ranks with the design's floating bar. First run goes to the welcome screen. */
export default function TabLayout() {
  const profile = useProfile();
  const checkedIn = useMyCheckIn();

  if (profile.status === 'new') return <Redirect href="/welcome" />;

  return (
    <Tabs>
      <TabSlot style={TAB_SLOT_STYLE} />
      <TabList asChild>
        <TabBar>
          <TabTrigger name="index" href="/" asChild>
            {/* Live dot while you're checked in somewhere, so you don't forget to leave. */}
            <TabButton icon="home" label="Play" live={!!checkedIn} />
          </TabTrigger>
          <TabTrigger name="map" href="/map" asChild>
            <TabButton icon="pin" label="Map" />
          </TabTrigger>
          <TabTrigger name="ranks" href="/ranks" asChild>
            <TabButton icon="trophy" label="Ranks" />
          </TabTrigger>
        </TabBar>
      </TabList>
    </Tabs>
  );
}
