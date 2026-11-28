import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { DISTRICTS_BY_NAME, type DistrictId } from '@/features/districts/districts';
import { checkName, MAX_NAME_LENGTH, type NameCheck } from '@/features/profile/profile';
import { colors, radius, space, type } from '@/theme/tokens';

const NAME_ERROR: Record<Extract<NameCheck, { ok: false }>['reason'], string> = {
  empty: "Type a name so people know who they're playing.",
  'too-long': `Keep it to ${MAX_NAME_LENGTH} characters.`,
};

type Props = {
  name: string;
  district: DistrictId;
  onSave: (next: { name: string; district: DistrictId }) => void;
  onCancel: () => void;
};

/** Change your name and district team, in place of the details card. */
export function EditProfileCard({ name, district, onSave, onCancel }: Props) {
  const [draftName, setDraftName] = useState(name);
  const [draftDistrict, setDraftDistrict] = useState<DistrictId>(district);
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const checked = checkName(draftName);
    if (!checked.ok) {
      setError(NAME_ERROR[checked.reason]);
      return;
    }
    onSave({ name: checked.name, district: draftDistrict });
  };

  return (
    <Card elevation="high" style={{ borderRadius: radius.xl, gap: space.lg }}>
      <Text accessibilityRole="header" style={[type.section, { color: colors.text }]}>
        Edit profile
      </Text>

      <View style={{ gap: space.tight }}>
        <Text style={[type.caption, { color: colors.muted }]}>Your name</Text>
        <TextInput
          value={draftName}
          onChangeText={(text) => {
            setDraftName(text);
            setError(null);
          }}
          onSubmitEditing={save}
          maxLength={MAX_NAME_LENGTH}
          autoCapitalize="words"
          autoComplete="given-name"
          returnKeyType="done"
          accessibilityLabel="Your name"
          placeholder="Your name"
          placeholderTextColor={colors.muted}
          style={[
            type.label,
            {
              minHeight: 50,
              paddingHorizontal: space.lg,
              borderRadius: radius.md,
              borderCurve: 'continuous',
              borderWidth: 2,
              borderColor: error ? colors.danger : colors.outline,
              backgroundColor: colors.card,
              color: colors.text,
            },
          ]}
        />
        {error ? (
          <Text accessibilityRole="alert" style={[type.caption, { color: colors.danger }]}>
            {error}
          </Text>
        ) : null}
      </View>

      <View style={{ gap: space.tight }}>
        <Text style={[type.caption, { color: colors.muted }]}>Your district team</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {DISTRICTS_BY_NAME.map((d) => (
            <Chip
              key={d.id}
              label={d.short}
              accessibilityLabel={d.name}
              selected={d.id === draftDistrict}
              onPress={() => setDraftDistrict(d.id)}
            />
          ))}
        </View>
      </View>

      <View style={{ gap: space.sm }}>
        <Button label="Save" onPress={save} />
        <Button label="Cancel" variant="ghost" size="sm" onPress={onCancel} />
      </View>
    </Card>
  );
}
