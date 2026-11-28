import { View } from 'react-native';

import { GroupTitle } from '@/components/ranks-profile/details-card';
import { SettingRow, SettingsCard } from '@/components/ranks-profile/settings-card';
import { useHomeReminderResult } from '@/features/community/home-reminder';
import { REMINDER_LEAD_MINUTES, reminderMessage, type OpenHour } from '@/features/community/open-hours';
import { cancelOpenHourReminders, setMyCheckInHidden, useOpenHour } from '@/features/community/store';
import type { Settings } from '@/features/profile/profile';
import { setSetting, useSettings } from '@/features/profile/store';
import { space } from '@/theme/tokens';

/** Copy from the design. */
const ROWS: { key: keyof Settings; label: string; hint: string }[] = [
  { key: 'requests', label: 'Match requests', hint: 'Tell me when someone wants a game' },
  { key: 'reminders', label: 'Open hour reminders', hint: `${REMINDER_LEAD_MINUTES} minutes before your home spot` },
  { key: 'visible', label: 'Show me at a spot', hint: 'Only while I am checked in' },
  { key: 'friendlyOnly', label: 'Friendly games only', hint: 'No ranked results for me' },
];

/** The toast after switching reminders on; the reminder itself is scheduled by home-reminder.ts. */
function remindersOnMessage(homeId: string | undefined, openHour: OpenHour | undefined): string {
  if (!homeId) return 'Pick a home spot to get open hour reminders.';
  if (!openHour) return 'Your home spot has no open hour yet, so there is nothing to remind you of.';
  return 'Open hour reminders on';
}

type Props = {
  homeId?: string;
  /** Short confirmation for the screen's toast. */
  onMessage: (text: string) => void;
};

/**
 * The four switches, all read by the stores: "Match requests" before a request
 * goes into your feed or opens by itself; "Open hour reminders" lets
 * home-reminder.ts keep your home spot's reminder scheduled (its hint says when
 * notifications are blocked), and off cancels every one set; "Show me at a
 * spot" hides your check-ins (the running one too) from other players;
 * "Friendly games only" stops ranked result entry.
 */
export function ProfileSettings({ homeId, onMessage }: Props) {
  const settings = useSettings();
  const openHour = useOpenHour(homeId);
  const reminderResult = useHomeReminderResult();
  const reminderProblem = reminderResult && reminderResult !== 'scheduled' ? reminderMessage(reminderResult, openHour) : undefined;

  const remindersChanged = (on: boolean) => {
    setSetting('reminders', on);
    if (on) {
      onMessage(remindersOnMessage(homeId, openHour));
      return;
    }
    cancelOpenHourReminders()
      .then(() => onMessage('Open hour reminders off'))
      .catch((e: unknown) => {
        console.warn('Cancelling open hour reminders failed:', e);
        onMessage("Couldn't cancel a reminder that was already set.");
      });
  };

  const changed = (key: keyof Settings, value: boolean) => {
    if (key === 'reminders') {
      remindersChanged(value);
      return;
    }
    setSetting(key, value);
    if (key === 'visible') setMyCheckInHidden(!value);
  };

  return (
    <View style={{ gap: space.sm }}>
      <GroupTitle>Settings</GroupTitle>
      <SettingsCard>
        {ROWS.map((row) => (
          <SettingRow
            key={row.key}
            label={row.label}
            hint={row.key === 'reminders' && settings.reminders && reminderProblem ? reminderProblem : row.hint}
            value={settings[row.key]}
            onChange={(value) => changed(row.key, value)}
          />
        ))}
      </SettingsCard>
    </View>
  );
}
