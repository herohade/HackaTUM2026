import { NativeTabs } from 'expo-router/native-tabs';

import { useMyCheckIn } from '@/features/community/store';

export default function TabLayout() {
  const checkedIn = useMyCheckIn();

  return (
    <NativeTabs>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon sf={{ default: 'map', selected: 'map.fill' }} md="map" />
        <NativeTabs.Trigger.Label>Courts</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="matches">
        <NativeTabs.Trigger.Icon sf={{ default: 'calendar', selected: 'calendar' }} md="event" />
        <NativeTabs.Trigger.Label>Matches</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Icon sf={{ default: 'person', selected: 'person.fill' }} md="person" />
        <NativeTabs.Trigger.Label>You</NativeTabs.Trigger.Label>
        {/* Dot while you're checked in somewhere, so you don't forget to leave. */}
        {checkedIn ? <NativeTabs.Trigger.Badge /> : null}
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
