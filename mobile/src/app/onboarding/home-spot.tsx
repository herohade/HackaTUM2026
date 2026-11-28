/**
 * Design "13 Pick your home spot" (Onboarding.dc.html), the last onboarding
 * step: the real spots nearest to you, filtered by what you play. Continue
 * saves the spot with your account (POST /me/home with the backend), then
 * creates your profile with that spot as home and its district as your team.
 * Back returns to Kindl's intro, which pushed this screen.
 *
 * Signed in without onboarding running (opened to change the spot later),
 * Continue just moves your home spot and goes back.
 */
import { Redirect } from 'expo-router';
import { useMemo, useState } from 'react';
import { AccessibilityInfo, Text, View } from 'react-native';

import { AuthField } from '@/components/auth/auth-field';
import { enterApp } from '@/components/auth/navigation';
import { ScreenWithFooter } from '@/components/auth/screen-with-footer';
import { SpotOption } from '@/components/auth/spot-option';
import { StepProgress, ONBOARDING_STEPS } from '@/components/auth/step-progress';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { BackButton, goBack } from '@/components/screen-header';
import { TextLink } from '@/components/welcome-offline/text-link';
import {
  DEFAULT_SPORT_CHOICES,
  MAX_SPOTS,
  nearestSpots,
  SPORT_CHOICES,
  SPOTS_PAGE,
  spotMeta,
  toggleChoice,
  type SpotOption as SpotChoice,
  type SportChoice,
} from '@/features/auth/home-spot-choice';
import {
  changeHomeSpot,
  finishOnboarding,
  knownName,
  useOnboardingDraft,
  type HomeSaveResult,
  type OnboardingDraft,
} from '@/features/auth/onboarding';
import { useLiveCounts } from '@/features/community/store';
import { spotName } from '@/features/courts/format';
import { MUNICH_CENTER } from '@/features/courts/nearby';
import { MAP_CREDIT, type Court } from '@/features/courts/osm';
import { useCourts } from '@/features/courts/use-courts';
import { districtAt, districtOfCourt, type District } from '@/features/districts/districts';
import { requestLocation, useLocation, type LocationState } from '@/features/location/use-location';
import { checkName, isSignedIn, MAX_NAME_LENGTH } from '@/features/profile/profile';
import { useProfile } from '@/features/profile/store';
import { colors, fonts, radius, space, type } from '@/theme/tokens';

type Mode = { kind: 'onboarding'; draft: OnboardingDraft } | { kind: 'change' };

const NAME_PROBLEM = {
  empty: 'Add a name so buddies know who you are.',
  'too-long': `Keep it to ${MAX_NAME_LENGTH} characters or fewer.`,
} as const;

const SAVE_PROBLEM = 'Couldn’t save your home spot. Check your connection and try again.';
const SAVED: HomeSaveResult = { ok: true };

export default function HomeSpotScreen() {
  const draft = useOnboardingDraft();
  const profile = useProfile();
  if (draft) return <HomeSpotPicker mode={{ kind: 'onboarding', draft }} />;
  if (isSignedIn(profile)) return <HomeSpotPicker mode={{ kind: 'change' }} />;
  // Not signing in and no profile (a reload, a stray link): the tabs send a new user to Welcome.
  return <Redirect href="/" />;
}

function HomeSpotPicker({ mode }: { mode: Mode }) {
  const { data: courts = [] } = useCourts();
  const location = useLocation();
  const liveCounts = useLiveCounts();
  const [choices, setChoices] = useState<ReadonlySet<SportChoice>>(DEFAULT_SPORT_CHOICES);
  const [limit, setLimit] = useState(SPOTS_PAGE);
  const [pickedId, setPickedId] = useState<string | undefined>(undefined);
  const [name, setName] = useState('');
  const [triedToSubmit, setTriedToSubmit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saveProblem, setSaveProblem] = useState<string | undefined>(undefined);

  const located = location.status === 'located';
  const from = located ? location.position : MUNICH_CENTER;
  const options = useMemo(() => nearestSpots(courts, from, choices, liveCounts, limit), [courts, from, choices, liveCounts, limit]);
  // The design preselects the first spot; a pick that the filter hid falls back to it too.
  const selected = options.find((o) => o.court.id === pickedId) ?? options[0];
  const district: District = selected ? districtOfCourt(selected.court) : districtAt(from.lat, from.lon);

  const asksName = mode.kind === 'onboarding' && knownName(mode.draft) === null;
  const nameCheck = checkName(mode.kind === 'onboarding' ? (knownName(mode.draft) ?? name) : '');
  const nameProblem = asksName && triedToSubmit && !nameCheck.ok ? NAME_PROBLEM[nameCheck.reason] : undefined;

  /** Onboarding needs a name before the profile can exist; announces the problem when it's missing. */
  function nameOrComplain(): string | null {
    if (nameCheck.ok) return nameCheck.name;
    setTriedToSubmit(true);
    AccessibilityInfo.announceForAccessibility(NAME_PROBLEM[nameCheck.reason]);
    return null;
  }

  /** What Continue saves: all of onboarding, or (changing it later) just the spot. Null while the name is missing. */
  function saveFor(court: Court | undefined): (() => Promise<HomeSaveResult>) | null {
    if (mode.kind === 'change') return () => (court ? changeHomeSpot({ district: district.id, court }) : Promise.resolve(SAVED));
    const finalName = nameOrComplain();
    if (!finalName) return null;
    return () => finishOnboarding(mode.draft, { name: finalName, district: district.id, court });
  }

  /** Saves the spot with your account (on the server, with the backend), then home or back. On failure it says so and stays. */
  async function finish(court: Court | undefined) {
    if (busy) return;
    const save = saveFor(court);
    if (!save) return;
    setBusy(true);
    setSaveProblem(undefined);
    const saved = await save();
    setBusy(false);
    if (!saved.ok) {
      setSaveProblem(SAVE_PROBLEM);
      AccessibilityInfo.announceForAccessibility(SAVE_PROBLEM);
      return;
    }
    if (mode.kind === 'onboarding') enterApp();
    else goBack();
  }

  const continueLabel = mode.kind === 'onboarding' ? 'Continue' : 'Make it my home spot';
  const footer = (
    <>
      {saveProblem ? (
        <Text accessibilityLiveRegion="polite" style={[type.label, { color: colors.danger }]}>
          {saveProblem}
        </Text>
      ) : null}
      <Button
        label={busy ? 'Saving…' : continueLabel}
        size="lg"
        disabled={!selected || busy}
        onPress={() => void finish(selected?.court)}
      />
      <Text style={[type.caption, { color: colors.muted, textAlign: 'center' }]}>
        Under 16? Ask a parent first. We never show your exact location.
      </Text>
    </>
  );

  return (
    <ScreenWithFooter footer={footer}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 46 }}>
        <BackButton />
        {mode.kind === 'onboarding' ? (
          <>
            <StepProgress step={ONBOARDING_STEPS} />
            <TextLink tone="light" label="Skip" accessibilityHint="Starts without a home spot" onPress={() => void finish(undefined)} />
          </>
        ) : null}
      </View>

      <View style={{ gap: space.tight }}>
        <Text accessibilityRole="header" style={[type.headline, { color: colors.text }]}>
          Pick your home spot
        </Text>
        <Text style={[type.body, { color: colors.body }]}>
          The table or court you&apos;ll visit most. Your visits score for it, and you can change it any time.
        </Text>
        <LocationNote location={location} />
      </View>

      {asksName ? (
        <AuthField
          label="What should buddies call you?"
          placeholder="First name or nickname"
          value={name}
          onChangeText={setName}
          maxLength={MAX_NAME_LENGTH}
          autoCapitalize="words"
          autoComplete="nickname"
          textContentType="nickname"
          returnKeyType="done"
          problem={nameProblem}
        />
      ) : null}

      <SpotList options={options} selectedId={selected?.court.id} located={located} onPick={setPickedId} />
      {options.length === limit && limit < MAX_SPOTS ? (
        <TextLink tone="light" label="Show more spots" onPress={() => setLimit((l) => Math.min(MAX_SPOTS, l + SPOTS_PAGE))} />
      ) : null}

      <DistrictStrip district={district} />
      <SportToggles choices={choices} onToggle={(choice) => setChoices((c) => toggleChoice(c, choice))} />

      {/* The credit sits with the spot list it belongs to, keeping the pinned footer short. */}
      <Text style={[type.caption, { color: colors.muted, textAlign: 'center' }]}>Court data {MAP_CREDIT}</Text>
    </ScreenWithFooter>
  );
}

/** "Your district team": follows the picked spot. */
function DistrictStrip({ district }: { district: District }) {
  return (
    <View
      style={{
        borderRadius: radius.lg,
        backgroundColor: colors.primarySoft,
        paddingVertical: space.md,
        paddingHorizontal: space.lg,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: space.md,
      }}
    >
      <Text style={[type.chip, { fontFamily: fonts.bodyBold, color: colors.body }]}>Your district team</Text>
      {/* One line, shrinking to fit: wrapping split "Schwabing-Freimann" mid-word on narrower phones. */}
      <Text
        accessibilityLiveRegion="polite"
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        style={[type.section, { flexShrink: 1, textAlign: 'right', color: colors.primaryText }]}
      >
        {district.name}
      </Text>
    </View>
  );
}

/** "What do you play?": filters the spots. TODO(backend): not saved to the profile yet (it has no sports field). */
function SportToggles({ choices, onToggle }: { choices: ReadonlySet<SportChoice>; onToggle: (choice: SportChoice) => void }) {
  return (
    <View style={{ gap: space.sm }}>
      <Text style={[type.eyebrow, { color: colors.muted }]}>What do you play?</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {SPORT_CHOICES.map(({ choice, label }) => (
          <Chip key={choice} label={label} selected={choices.has(choice)} onPress={() => onToggle(choice)} />
        ))}
      </View>
    </View>
  );
}

type SpotListProps = { options: SpotChoice[]; selectedId: string | undefined; located: boolean; onPick: (id: string) => void };

function SpotList({ options, selectedId, located, onPick }: SpotListProps) {
  if (options.length === 0) {
    return <Text style={[type.body, { color: colors.body }]}>No spots for that sport in Munich yet. Try another one.</Text>;
  }
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Home spot" style={{ gap: space.snug }}>
      {options.map((option) => (
        <SpotOption
          key={option.court.id}
          name={spotName(option.court)}
          meta={spotMeta(option, located)}
          sport={option.court.sport}
          selected={option.court.id === selectedId}
          onPress={() => onPick(option.court.id)}
        />
      ))}
    </View>
  );
}

/** Says whose "near" the list means, and offers to turn location on. */
function LocationNote({ location }: { location: LocationState }) {
  if (location.status === 'located') return null;
  if (location.status === 'checking' || location.status === 'locating') {
    return <Text style={[type.caption, { color: colors.muted }]}>Finding spots near you…</Text>;
  }
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.sm }}>
      <Text style={[type.caption, { color: colors.muted }]}>Showing spots near Marienplatz.</Text>
      <TextLink tone="light" label="Use my location" onPress={() => void requestLocation()} />
    </View>
  );
}
