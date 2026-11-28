// Design "7 Profile and settings" (Profile.dc.html). Below the design's sections sit the old "You" tab's
// functions (leave the court you're checked in at, your spots, your matches, the server status and
// Developer settings) so they stay reachable. Your name reaches the server from the root layout.
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Toast } from '@/components/banner';
import { Button } from '@/components/button';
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
import { isSignedIn, type Profile, type SignedInProfile } from '@/features/profile/profile';
import { signOut, updateProfile, useMe, useProfile } from '@/features/profile/store';
import { useHomeSpotId } from '@/features/profile/use-home-spot';
import { colors, radius, space, type } from '@/theme/tokens';

type Editing = 'none' | 'home-spot';

const toEdit = () => router.push('/profile/edit');

export default function ProfileScreen() {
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
        setToast(saved.ok ? 'Home spot saved' : "Couldn't save your home spot. Check your connection and try again.");
      });
    } else {
      updateProfile({ homeCourtId: courtId });
      setToast('Home spot saved');
    }
    // The open hour reminder moves with it (home-reminder.ts, mounted in the root layout);
    // the "Open hour reminders" row says if it can't be set.
    setEditing('none');
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen scroll contentStyle={{ gap: space.cozy }}>
        <ScreenHeader title="Profile" backLabel="Back to home" />
        <ProfileHero
          name={me.name}
          subtitle={heroSubtitle(profile, home)}
          stats={stats}
          actionLabel={signedIn ? 'Edit' : 'Sign in'}
          actionHint={signedIn ? 'Change your name, avatar and district' : 'Sign in to pick a name and a district team'}
          onAction={signedIn ? toEdit : () => router.push('/welcome')}
        />
        <CheckedInCard />

        {editing === 'home-spot' ? <HomeSpotCard current={homeId} onPick={pickHomeSpot} onCancel={() => setEditing('none')} /> : null}
        {editing === 'none' ? (
          <YourDetails profile={profile} home={home} onEdit={setEditing} />
        ) : null}

        <ProfileSettings homeId={homeId} onMessage={setToast} />
        <MySpots />
        <MyMatches />
        <AppInfo />
        <AccountActions signedIn={signedIn} />
        <Text selectable style={[type.caption, { color: colors.muted, textAlign: 'center' }]}>
          Court data: {SOURCE_CREDITS.osm}. {SOURCE_CREDITS.city}.
        </Text>
      </Screen>
      {/* Keyed by message: a new message restarts the toast's timer instead of inheriting the old one. */}
      {toast ? <Toast key={toast} message={toast} onHide={hideToast} /> : null}
    </View>
  );
}

function heroSubtitle(profile: Profile, home: Court | undefined): string {
  if (home) return `Regular at ${spotName(home)}`;
  if (isSignedIn(profile)) return `Team ${districtById(profile.district).short}`;
  return 'Just looking around';
}

function YourDetails({ profile, home, onEdit }: { profile: Profile; home?: Court; onEdit: (editing: Editing) => void }) {
  const signedIn: SignedInProfile | undefined = isSignedIn(profile) ? profile : undefined;
  // Picking needs a profile to keep it in; while just looking, the rows lead to sign-in.
  const signIn = () => router.push('/welcome');
  return (
    <View style={{ gap: space.sm }}>
      <GroupTitle>Your details</GroupTitle>
      <DetailsCard>
        <DetailRow
          label="Home spot"
          value={home ? spotName(home) : 'Not picked yet'}
          onPress={signedIn ? () => onEdit('home-spot') : signIn}
          accessibilityHint={signedIn ? 'Pick your home spot' : 'Sign in to pick your home spot'}
        />
        <DetailRow
          label="District team"
          value={signedIn ? districtById(signedIn.district).short : 'No team yet'}
          onPress={signedIn ? toEdit : signIn}
          accessibilityHint={signedIn ? 'Change your district team' : 'Sign in to join a district team'}
        />
        {/* English is the only language so far, so this row only shows it. */}
        <DetailRow label="Language" value="English" last />
      </DetailsCard>
    </View>
  );
}

/** Where your activity is kept, for "Delete my account and data". */
const DATA_KEPT = {
  phone: 'There is no account on a server yet. Everything you do stays on this phone and is gone when the app is fully closed.',
  server:
    "Your name, check-ins, matches, votes and photos are kept on the server under an anonymous account. The app can't delete them yet. Your team and settings stay on this phone.",
};

function AccountActions({ signedIn }: { signedIn: boolean }) {
  const [explainDelete, setExplainDelete] = useState(false);
  const { backend } = useCommunity();
  return (
    <View style={{ marginTop: 'auto', gap: space.xs, paddingTop: space.sm }}>
      {signedIn ? (
        <Button
          label="Sign out"
          variant="outline"
          style={{ minHeight: 50, borderRadius: radius.lg }}
          onPress={() => {
            signOut();
            // Profile is replaced, so "back" from the welcome screen can't return to a signed-out profile.
            router.replace('/welcome');
          }}
        />
      ) : (
        <Button label="Sign in" variant="primary" onPress={() => router.push('/welcome')} />
      )}
      <Button
        label="Delete my account and data"
        variant="danger"
        size="sm"
        accessibilityHint="Explains where your data is kept"
        onPress={() => setExplainDelete((v) => !v)}
      />
      {explainDelete ? (
        // TODO(backend): a real "delete my account and data"; server/ has no route for it yet.
        <Text style={[type.caption, { color: colors.body, textAlign: 'center' }]}>
          {backend === 'off' ? DATA_KEPT.phone : DATA_KEPT.server}
        </Text>
      ) : null}
    </View>
  );
}
