// Design "7 Profile and settings" (Profile.dc.html). Below the design's sections sit the old "You" tab's
// functions (leave the court you're checked in at, your spots, your matches, the server status and
// Developer settings) so they stay reachable. Your name reaches the server from the root layout.
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Toast } from '@/components/banner';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { AppInfo } from '@/components/ranks-profile/app-info';
import { DetailRow, DetailsCard, GroupTitle } from '@/components/ranks-profile/details-card';
import { HomeSpotCard } from '@/components/ranks-profile/home-spot-card';
import { CheckedInCard, MyMatches, MySpots } from '@/components/ranks-profile/my-activity';
import { ProfileHero } from '@/components/ranks-profile/profile-hero';
import { ProfileSettings } from '@/components/ranks-profile/profile-settings';
import { useCourtsById, useProfileStats } from '@/components/ranks-profile/use-ranks';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { changeHomeSpot } from '@/features/auth/onboarding';
import { useCommunity } from '@/features/community/store';
import { spotName } from '@/features/courts/format';
import { SOURCE_CREDITS, type Court } from '@/features/courts/osm';
import { districtById } from '@/features/districts/districts';
import { setLanguageSetting, t, type Key, type LangSetting, useLanguageSetting, useT } from '@/features/i18n';
import { isSignedIn, type Profile, type SignedInProfile } from '@/features/profile/profile';
import { signOut, updateProfile, useMe, useProfile } from '@/features/profile/store';
import { useHomeSpotId } from '@/features/profile/use-home-spot';
import { colors, radius, space, type } from '@/theme/tokens';

type Editing = 'none' | 'home-spot' | 'language';

const toEdit = () => router.push('/profile/edit');

export default function ProfileScreen() {
  const t = useT();
  const profile = useProfile();
  const me = useMe();
  const stats = useProfileStats();
  const homeId = useHomeSpotId();
  const home = useCourtsById().get(homeId ?? '');
  const [editing, setEditing] = useState<Editing>('none');
  const [toast, setToast] = useState<string | null>(null);
  const signedIn = isSignedIn(profile);
  // React Compiler keeps this stable, so store updates re-rendering the screen don't restart the toast's timer.
  const hideToast = () => setToast(null);

  const courtsById = useCourtsById();
  const pickHomeSpot = (courtId: string) => {
    const court = courtsById.get(courtId);
    // Saved with the account (the district follows the spot), so it's there on the next log-in too.
    if (court && signedIn) {
      changeHomeSpot({ district: profile.district, court }).then((saved) => {
        setToast(saved.ok ? t('profile.homeSaved') : t('profile.homeNotSaved'));
      });
    } else {
      updateProfile({ homeCourtId: courtId });
      setToast(t('profile.homeSaved'));
    }
    // The open hour reminder moves with it (home-reminder.ts, mounted in the root layout);
    // the "Open hour reminders" row says if it can't be set.
    setEditing('none');
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen scroll contentStyle={{ gap: space.cozy }}>
        <ScreenHeader title={t('profile.title')} backLabel={t('nav.backHome')} />
        <ProfileHero
          name={me.name}
          subtitle={heroSubtitle(profile, home)}
          stats={stats}
          actionLabel={signedIn ? t('common.edit') : t('common.signIn')}
          actionHint={signedIn ? t('profile.editHint') : t('profile.signInHint')}
          onAction={signedIn ? toEdit : () => router.push('/welcome')}
        />
        <CheckedInCard />

        {editing === 'home-spot' ? <HomeSpotCard current={homeId} onPick={pickHomeSpot} onCancel={() => setEditing('none')} /> : null}
        {editing === 'language' ? <LanguageCard onDone={() => setEditing('none')} /> : null}
        {editing === 'none' ? (
          <YourDetails profile={profile} home={home} onEdit={setEditing} />
        ) : null}

        <ProfileSettings homeId={homeId} onMessage={setToast} />
        <MySpots />
        <MyMatches />
        <AppInfo />
        <AccountActions signedIn={signedIn} />
        <Text selectable style={[type.caption, { color: colors.muted, textAlign: 'center' }]}>
          {t('credits.courtData')} {SOURCE_CREDITS.osm}. {SOURCE_CREDITS.city}.
        </Text>
      </Screen>
      {/* Keyed by message: a new message restarts the toast's timer instead of inheriting the old one. */}
      {toast ? <Toast key={toast} message={toast} onHide={hideToast} /> : null}
    </View>
  );
}

function heroSubtitle(profile: Profile, home: Court | undefined): string {
  if (home) return t('profile.regularAt', { spot: spotName(home) });
  if (isSignedIn(profile)) return t('profile.team', { district: districtById(profile.district).short });
  return t('profile.justLooking');
}

function YourDetails({ profile, home, onEdit }: { profile: Profile; home?: Court; onEdit: (editing: Editing) => void }) {
  const t = useT();
  const language = useLanguageSetting();
  const signedIn: SignedInProfile | undefined = isSignedIn(profile) ? profile : undefined;
  // Picking needs a profile to keep it in; while just looking, the rows lead to sign-in.
  const signIn = () => router.push('/welcome');
  return (
    <View style={{ gap: space.sm }}>
      <GroupTitle>{t('profile.yourDetails')}</GroupTitle>
      <DetailsCard>
        <DetailRow
          label={t('profile.homeSpot')}
          value={home ? spotName(home) : t('profile.notPicked')}
          onPress={signedIn ? () => onEdit('home-spot') : signIn}
          accessibilityHint={signedIn ? t('profile.pickHomeHint') : t('profile.signInHomeHint')}
        />
        <DetailRow
          label={t('profile.districtTeam')}
          value={signedIn ? districtById(signedIn.district).short : t('profile.noTeam')}
          onPress={signedIn ? toEdit : signIn}
          accessibilityHint={signedIn ? t('profile.changeTeamHint') : t('profile.signInTeamHint')}
        />
        {/* Works without an account: it's a setting of this phone (features/i18n). */}
        <DetailRow
          label={t('language.label')}
          value={t(LANGUAGE_LABEL[language])}
          onPress={() => onEdit('language')}
          accessibilityHint={t('language.hint')}
          last
        />
      </DetailsCard>
    </View>
  );
}

const LANGUAGE_LABEL: Record<LangSetting, Key> = { system: 'language.system', de: 'language.de', en: 'language.en' };
const LANGUAGE_CHOICES: LangSetting[] = ['system', 'de', 'en'];

/** "Language": follow the phone, or always German / English. Saved on this phone. */
function LanguageCard({ onDone }: { onDone: () => void }) {
  const t = useT();
  const language = useLanguageSetting();
  return (
    <View style={{ gap: space.sm }}>
      <GroupTitle>{t('language.label')}</GroupTitle>
      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {LANGUAGE_CHOICES.map((choice) => (
          <Chip
            key={choice}
            label={t(LANGUAGE_LABEL[choice])}
            selected={choice === language}
            onPress={() => {
              setLanguageSetting(choice);
              onDone();
            }}
          />
        ))}
      </View>
    </View>
  );
}

function AccountActions({ signedIn }: { signedIn: boolean }) {
  const t = useT();
  const [explainDelete, setExplainDelete] = useState(false);
  const { backend } = useCommunity();
  // With an account on the server the button opens the delete screen.
  const canDelete = signedIn && backend !== 'off';
  return (
    <View style={{ marginTop: 'auto', gap: space.xs, paddingTop: space.sm }}>
      {signedIn ? (
        <Button
          label={t('common.signOut')}
          variant="outline"
          style={{ minHeight: 50, borderRadius: radius.lg }}
          onPress={() => {
            signOut();
            // Profile is replaced, so "back" from the welcome screen can't return to a signed-out profile.
            router.replace('/welcome');
          }}
        />
      ) : (
        <Button label={t('common.signIn')} variant="primary" onPress={() => router.push('/welcome')} />
      )}
      <Button
        label={t('profile.delete')}
        variant="danger"
        size="sm"
        accessibilityHint={canDelete ? t('profile.deleteOpens') : t('profile.deleteHint')}
        onPress={() => (canDelete ? router.push('/profile/delete') : setExplainDelete((v) => !v))}
      />
      {explainDelete ? (
        // A guest and the demo have no account on a server to delete: say where the data is.
        <Text style={[type.caption, { color: colors.body, textAlign: 'center' }]}>
          {backend === 'off' ? t('profile.dataPhone') : t('profile.dataServer')}
        </Text>
      ) : null}
    </View>
  );
}
