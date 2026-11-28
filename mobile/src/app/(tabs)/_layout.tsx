import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import type { ViewStyle } from 'react-native';

import { TabBar, TabButton } from '@/components/tab-bar';
import { useIsGuest } from '@/features/auth/session';
import { useMyCheckIn } from '@/features/community/store';

/**
 * TabSlot's container defaults to `flexShrink: 0` with an auto basis
 * (expo-router/build/ui/TabSlot.js), so on react-native-web a tab screen grew
 * to its content's height: the page scrolled instead of the screen, the
 * floating tab bar scrolled away, and the map's web list rendered every row.
 * Sizing it from the space left over keeps each tab screen exactly the window.
 */
const TAB_SLOT_STYLE: ViewStyle = { flexShrink: 1, flexBasis: 0 };

/** Hidden, not removed: the triggers inside still register the tabs' routes. */
const HIDDEN: ViewStyle = { display: 'none' };

/**
 * Play / Map / Ranks with the design's floating bar. The map is open to guests,
 * without the bar (they get a back button to Welcome on the map instead); Play
 * and Ranks send them to Welcome themselves (components/auth/account-gate.tsx).
 */
export default function TabLayout() {
  const checkedIn = useMyCheckIn();
  const guest = useIsGuest();

  return (
    <Tabs>
      <TabSlot style={TAB_SLOT_STYLE} />
      <TabList asChild>
        <TabBar style={guest ? HIDDEN : undefined}>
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
