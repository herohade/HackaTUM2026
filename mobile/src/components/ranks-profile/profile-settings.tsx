import { View } from 'react-native';

import { GroupTitle } from '@/components/ranks-profile/details-card';
import { SettingRow, SettingsCard } from '@/components/ranks-profile/settings-card';
import { useHomeReminderResult } from '@/features/community/home-reminder';
import { REMINDER_LEAD_MINUTES, reminderMessage, type OpenHour } from '@/features/community/open-hours';
import { cancelOpenHourReminders, setMyCheckInHidden, useOpenHour } from '@/features/community/store';
import { t, type Key, useT } from '@/features/i18n';
import type { Settings } from '@/features/profile/profile';
import { setSetting, useSettings } from '@/features/profile/store';
import { space } from '@/theme/tokens';

/** Copy from the design. */
const ROWS: { key: keyof Settings; label: Key; hint: Key }[] = [
  { key: 'requests', label: 'settings.requests', hint: 'settings.requestsHint' },
  { key: 'reminders', label: 'settings.reminders', hint: 'settings.remindersHint' },
  { key: 'visible', label: 'settings.visible', hint: 'settings.visibleHint' },
  { key: 'friendlyOnly', label: 'settings.friendlyOnly', hint: 'settings.friendlyOnlyHint' },
];

/** The toast after switching reminders on; the reminder itself is scheduled by home-reminder.ts. */
function remindersOnMessage(homeId: string | undefined, openHour: OpenHour | undefined): string {
  if (!homeId) return t('settings.pickHomeFirst');
  if (!openHour) return t('settings.homeNoOpenHour');
  return t('settings.remindersOn');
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
  const t = useT();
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
      .then(() => onMessage(t('settings.remindersOff')))
      .catch((e: unknown) => {
        console.warn('Cancelling open hour reminders failed:', e);
        onMessage(t('settings.cancelFailed'));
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
      <GroupTitle>{t('settings.title')}</GroupTitle>
      <SettingsCard>
        {ROWS.map((row) => (
          <SettingRow
            key={row.key}
            label={t(row.label)}
            hint={row.key === 'reminders' && settings.reminders && reminderProblem ? reminderProblem : t(row.hint, { minutes: REMINDER_LEAD_MINUTES })}
            value={settings[row.key]}
            onChange={(value) => changed(row.key, value)}
          />
        ))}
      </SettingsCard>
    </View>
  );
}
