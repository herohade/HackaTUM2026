/**
 * Design "16 Change my info" (EditProfile.dc.html), from the profile's "Edit".
 * Your avatar colour, nickname and district team (the app's teams, not in the
 * design), your home spot, and a link to reset your password. Nothing changes
 * until "Save changes". Your name reaches the server from the root layout;
 * the avatar colour, home spot and district are saved with the account
 * (features/profile/save-my-info.ts).
 *
 * Not here yet, unlike the design: changing your email (the server has no
 * route for it) and a language picker (English is the only language).
 * "Delete my account and data" stays on the profile, which explains where
 * your data is kept.
 */
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { Avatar, MY_AVATAR_COLORS } from '@/components/avatar';
import { ScreenWithFooter } from '@/components/auth/screen-with-footer';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { DetailRow, DetailsCard } from '@/components/ranks-profile/details-card';
import { HomeSpotCard } from '@/components/ranks-profile/home-spot-card';
import { useCourtsById } from '@/components/ranks-profile/use-ranks';
import { ScreenHeader } from '@/components/screen-header';
import { tap } from '@/components/tap';
import { spotName } from '@/features/courts/format';
import { DISTRICTS_BY_NAME, type DistrictId } from '@/features/districts/districts';
import {
  AVATAR_COLOR_IDS,
  checkName,
  isSignedIn,
  MAX_NAME_LENGTH,
  type AvatarColorId,
  type NameCheck,
  type SignedInProfile,
} from '@/features/profile/profile';
import { saveMyInfo } from '@/features/profile/save-my-info';
import { ME_ID, useProfile } from '@/features/profile/store';
import { useHomeSpotId } from '@/features/profile/use-home-spot';
import { colors, radius, space, type } from '@/theme/tokens';

const NAME_ERROR: Record<Extract<NameCheck, { ok: false }>['reason'], string> = {
  empty: "Type a name so people know who they're playing.",
  'too-long': `Keep it to ${MAX_NAME_LENGTH} characters.`,
};

const BIG_AVATAR = 84;
const SWATCH = 36;
const SWATCH_RING = 4;
const FIELD_HEIGHT = 54;

export default function EditProfileScreen() {
  const profile = useProfile();
  // Only a signed-in profile has anything to change; a guest goes back to the profile.
  if (!isSignedIn(profile)) return <Redirect href="/profile" />;
  return <EditForm profile={profile} />;
}

function EditForm({ profile }: { profile: SignedInProfile }) {
  const homeId = useHomeSpotId();
  const courts = useCourtsById();
  const [name, setName] = useState(profile.name);
  const [district, setDistrict] = useState<DistrictId>(profile.district);
  const [avatar, setAvatar] = useState<AvatarColorId>(profile.avatarColor ?? 'violet');
  const [homeCourtId, setHomeCourtId] = useState(homeId);
  const [pickingHome, setPickingHome] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const home = homeCourtId ? courts.get(homeCourtId) : undefined;

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const save = async () => {
    if (saving) return;
    const checked = checkName(name);
    if (!checked.ok) {
      setError(NAME_ERROR[checked.reason]);
      return;
    }
    setSaving(true);
    setSaveError(null);
    const saved = await saveMyInfo({ name: checked.name, district, avatarColor: avatar, home });
    setSaving(false);
    if (saved.ok) router.back();
    else setSaveError("Your home spot couldn't be saved. Check your connection and try again.");
  };

  return (
    <ScreenWithFooter
      contentStyle={{ gap: space.lg }}
      footer={
        <>
          {saveError ? (
            <Text accessibilityRole="alert" style={[type.caption, { color: colors.danger, textAlign: 'center' }]}>
              {saveError}
            </Text>
          ) : null}
          <Button label={saving ? 'Saving…' : 'Save changes'} size="lg" disabled={saving} onPress={save} style={{ borderRadius: 22 }} />
        </>
      }
    >
      <View style={{ marginTop: -space.md }}>
        <ScreenHeader title="Change my info" backLabel="Back to Me" />
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
        <Avatar name={name} id={ME_ID} size={BIG_AVATAR} ring color={MY_AVATAR_COLORS[avatar].color} />
        <View style={{ flex: 1, gap: space.sm }}>
          <Text style={[type.chip, { color: colors.text }]}>Avatar colour</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel="Avatar colour" style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {AVATAR_COLOR_IDS.map((id) => (
              <Swatch key={id} id={id} selected={id === avatar} onPress={() => setAvatar(id)} />
            ))}
          </View>
        </View>
      </View>

      <View style={{ gap: space.tight }}>
        <Text nativeID="nickname-label" style={[type.chip, { color: colors.text }]}>
          Nickname
        </Text>
        <TextInput
          value={name}
          onChangeText={(text) => {
            setName(text);
            setError(null);
          }}
          onSubmitEditing={save}
          maxLength={MAX_NAME_LENGTH}
          autoCapitalize="words"
          autoComplete="nickname"
          returnKeyType="done"
          accessibilityLabelledBy="nickname-label"
          accessibilityLabel="Nickname"
          style={[
            type.label,
            {
              minHeight: FIELD_HEIGHT,
              paddingHorizontal: space.lg,
              borderRadius: radius.lg,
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
        <Text style={[type.chip, { color: colors.text }]}>District team</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {DISTRICTS_BY_NAME.map((d) => (
            <Chip key={d.id} label={d.short} accessibilityLabel={d.name} selected={d.id === district} onPress={() => setDistrict(d.id)} />
          ))}
        </View>
      </View>

      {pickingHome ? (
        <HomeSpotCard
          current={homeCourtId}
          onPick={(id) => {
            setHomeCourtId(id);
            setPickingHome(false);
          }}
          onCancel={() => setPickingHome(false)}
        />
      ) : (
        <DetailsCard>
          <DetailRow
            label="Home spot"
            value={home ? `${spotName(home)} · change` : 'Pick one'}
            onPress={() => setPickingHome(true)}
            accessibilityHint="Pick your home spot"
          />
          <DetailRow
            label="Password"
            value="Send me a reset link"
            onPress={() => router.push('/reset-password')}
            accessibilityHint="Opens the password reset"
            last
          />
        </DetailsCard>
      )}
    </ScreenWithFooter>
  );
}

function Swatch({ id, selected, onPress }: { id: AvatarColorId; selected: boolean; onPress: () => void }) {
  const { name, color } = MY_AVATAR_COLORS[id];
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={name}
      accessibilityState={{ checked: selected }}
      onPress={() => {
        tap();
        onPress();
      }}
      style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
    >
      <View
        style={{
          width: SWATCH,
          height: SWATCH,
          borderRadius: SWATCH / 2,
          backgroundColor: color,
          borderWidth: SWATCH_RING,
          borderColor: selected ? colors.text : colors.card,
        }}
      />
    </Pressable>
  );
}
