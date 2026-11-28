// "Other hours" under Court info on the spot page: vote for a from-to range of your own.
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Stepper } from '@/components/ui';
import { colors, space, type } from '@/theme/tokens';

const pad = (n: number) => String(n).padStart(2, '0');

/** "None of these": vote for a specific from–to range, stored as `HH-HH` (see facts.ts). */
export function CustomHours({ onSubmit, startOpen = false, initial, submitLabel }: {
  onSubmit: (value: string) => void;
  /** Host tools: the pickers show straight away, without the "Other hours" button. */
  startOpen?: boolean;
  /** Start from these hours (`HH-HH`) instead of 8 to 22. */
  initial?: string;
  /** Button text instead of "Vote for …", e.g. "Set 8:00 to 22:00". */
  submitLabel?: (from: number, to: number) => string;
}) {
  const range = initial ? /^(\d{2})-(\d{2})$/.exec(initial) : null;
  const [open, setOpen] = useState(startOpen);
  const [from, setFrom] = useState(range ? Number(range[1]) : 8);
  const [to, setTo] = useState(range ? Number(range[2]) : 22);

  if (!open) return <Button label="Other hours" variant="outline" size="sm" onPress={() => setOpen(true)} />;

  // Opening stays before closing, and both stay within the day.
  const setFromClamped = (n: number) => setFrom(Math.max(0, Math.min(to - 1, n)));
  const setToClamped = (n: number) => setTo(Math.min(24, Math.max(from + 1, n)));

  return (
    <View style={{ gap: space.md }}>
      <View style={{ gap: space.sm }}>
        <HourPicker label="From" value={from} onChange={setFromClamped} />
        <HourPicker label="To" value={to} onChange={setToClamped} />
      </View>
      <Button
        label={submitLabel ? submitLabel(from, to) : `Vote for ${from}:00 to ${to}:00`}
        size="sm"
        onPress={() => {
          onSubmit(`${pad(from)}-${pad(to)}`);
          if (!startOpen) setOpen(false);
        }}
      />
    </View>
  );
}

function HourPicker({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
      <Text style={[type.label, { color: colors.text }]}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Stepper label="−" accessibilityLabel={`${label} one hour earlier`} onPress={() => onChange(value - 1)} />
        <Text
          accessibilityLabel={`${label} ${value}:00`}
          style={[type.heading, { color: colors.text, fontVariant: ['tabular-nums'], minWidth: 64, textAlign: 'center' }]}
        >
          {value}:00
        </Text>
        <Stepper label="+" accessibilityLabel={`${label} one hour later`} onPress={() => onChange(value + 1)} />
      </View>
    </View>
  );
}
