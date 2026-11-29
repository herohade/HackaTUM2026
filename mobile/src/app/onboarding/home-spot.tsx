/**
 * Design "9 Pick your home spot" (Onboarding.dc.html), the last onboarding
 * step: the real spots nearest to you, filtered by what you play. Continue
 * saves the spot with your account (POST /me/home with the backend), then
 * creates your profile with that spot as home and its district as your team.
 * Back returns to Kindl's intro, which pushed this screen.
 *
 * Signed in without onboarding running (Home's "Find a spot", or to change the
 * spot later), Continue just moves your home spot and goes back.
 */
import { Redirect, useNavigation } from 'expo-router';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Text, View } from 'react-native';

import { AuthField } from '@/components/auth/auth-field';
import { enterApp } from '@/components/auth/navigation';
import { ScreenWithFooter } from '@/components/auth/screen-with-footer';
import { SportToggle } from '@/components/auth/sport-toggle';
import { SpotOption, SpotOptionSkeleton } from '@/components/auth/spot-option';
import { StepProgress, ONBOARDING_STEPS } from '@/components/auth/step-progress';
import { Button } from '@/components/button';
import { Animate, PopIn } from '@/components/motion';
import { BackButton, goBack } from '@/components/screen-header';
import { TextLink } from '@/components/welcome-offline/text-link';
import {
  DEFAULT_SPORT_CHOICES,
  MAX_SPOTS,
  nearestSpots,
  nearFrom,
  selectedSpot,
  SPORT_CHOICES,
  SPOTS_PAGE,
  spotMeta,
  spotOption,
  toggleChoice,
  withPicked,
  type NearFrom,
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
import { t, useT } from '@/features/i18n';
import { requestLocation, useLocation, type LocationState } from '@/features/location/use-location';
import { checkName, isSignedIn, MAX_NAME_LENGTH } from '@/features/profile/profile';
import { useProfile } from '@/features/profile/store';
import { colors, fonts, motion, radius, space, type } from '@/theme/tokens';

type Mode = { kind: 'onboarding'; draft: OnboardingDraft } | { kind: 'change' };

/** Read when shown, so the text follows the app language. */
const NAME_PROBLEM = {
  empty: () => t('signup.nameEmpty'),
  'too-long': () => t('signup.tooLong', { count: MAX_NAME_LENGTH }),
} as const;
const SAVED: HomeSaveResult = { ok: true };

/** A GPS fix indoors can take long or never come (the status then stays 'locating'); past this the list shows Marienplatz. */
const LOCATING_PATIENCE_MS = 8000;
const ROW_STAGGER_MS = 70;

export default function HomeSpotScreen() {
  const draft = useOnboardingDraft();
  const profile = useProfile();
  if (draft) return <HomeSpotPicker mode={{ kind: 'onboarding', draft }} />;
  if (isSignedIn(profile)) return <HomeSpotPicker mode={{ kind: 'change' }} />;
  // Not signing in and no profile (a reload, a stray link): the tabs send a new user to Welcome.
  return <Redirect href="/" />;
}

/** True once we've waited `LOCATING_PATIENCE_MS` for a fix. It stays true, so a later retry doesn't bring the skeletons back. */
function useGaveUpWaiting(status: LocationState['status']): boolean {
  const waiting = status === 'checking' || status === 'locating';
  const [gaveUp, setGaveUp] = useState(false);
  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setTimeout(() => setGaveUp(true), LOCATING_PATIENCE_MS);
    return () => clearTimeout(timer);
  }, [waiting]);
  return gaveUp;
}

type SpotChoiceState = {
  near: NearFrom;
  /** The nearest spots of the chosen sports, before the pick is pinned in. */
  nearest: SpotChoice[];
  /** What the list shows: `nearest` plus the pick when it fell out. */
  options: SpotChoice[];
  selected: SpotChoice | undefined;
  district: District;
  pick: (court: Court) => void;
};

/** The spot list and the pick, kept stable while location and the sport filter change. */
function useSpotChoice(choices: ReadonlySet<SportChoice>, limit: number): SpotChoiceState {
  const { data: courts = [] } = useCourts();
  const location = useLocation();
  const near = nearFrom(location, useGaveUpWaiting(location.status));
  const liveCounts = useLiveCounts();
  const [tapped, setTapped] = useState<Court | undefined>(undefined);

  // No useMemo: the React Compiler memoizes this on its inputs.
  const from = near.kind === 'you' ? near.position : MUNICH_CENTER;
  const nearest = nearestSpots(courts, from, choices, liveCounts, limit);

  const tappedOption = tapped ? spotOption(tapped, from, liveCounts) : undefined;
  const selected = selectedSpot(near, nearest, tappedOption);
  const district = selected ? districtOfCourt(selected.court) : districtAt(from.lat, from.lon);
  return { near, nearest, options: withPicked(nearest, tappedOption), selected, district, pick: setTapped };
}

function HomeSpotPicker({ mode }: { mode: Mode }) {
  const t = useT();
  const navigation = useNavigation();
  const [choices, setChoices] = useState<ReadonlySet<SportChoice>>(DEFAULT_SPORT_CHOICES);
  const [limit, setLimit] = useState(SPOTS_PAGE);
  const { near, nearest, options, selected, district, pick } = useSpotChoice(choices, limit);
  const [name, setName] = useState('');
  const [triedToSubmit, setTriedToSubmit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saveProblem, setSaveProblem] = useState<string | undefined>(undefined);

  const asksName = mode.kind === 'onboarding' && knownName(mode.draft) === null;
  const nameCheck = checkName(mode.kind === 'onboarding' ? (knownName(mode.draft) ?? name) : '');
  const nameProblem = asksName && triedToSubmit && !nameCheck.ok ? NAME_PROBLEM[nameCheck.reason]() : undefined;

  /** Onboarding needs a name before the profile can exist; announces the problem when it's missing. */
  function nameOrComplain(): string | null {
    if (nameCheck.ok) return nameCheck.name;
    setTriedToSubmit(true);
    AccessibilityInfo.announceForAccessibility(NAME_PROBLEM[nameCheck.reason]());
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
      setSaveProblem(t('profile.homeNotSaved'));
      AccessibilityInfo.announceForAccessibility(t('profile.homeNotSaved'));
      return;
    }
    if (mode.kind === 'onboarding') enterApp();
    // Back pressed while saving already left this screen; a second pop would close the one below.
    else if (navigation.isFocused()) goBack();
  }

  const continueLabel = mode.kind === 'onboarding' ? t('homePick.continue') : t('homePick.makeHome');
  const footer = (
    <>
      {saveProblem ? (
        <Text accessibilityLiveRegion="polite" style={[type.label, { color: colors.danger }]}>
          {saveProblem}
        </Text>
      ) : null}
      <Button
        label={busy ? t('homePick.saving') : continueLabel}
        size="lg"
        disabled={!selected || busy}
        onPress={() => void finish(selected?.court)}
      />
      <Text style={[type.caption, { color: colors.muted, textAlign: 'center' }]}>
        {t('homePick.under16')}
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
            <TextLink tone="light" label={t('intro.skip')} accessibilityHint={t('homePick.skipHint')} onPress={() => void finish(undefined)} />
          </>
        ) : null}
      </View>

      <View style={{ gap: space.tight }}>
        <Text accessibilityRole="header" style={[type.headline, { color: colors.text }]}>
          {t('homePick.title')}
        </Text>
        <Text style={[type.body, { color: colors.body }]}>{t('homePick.text')}</Text>
        <LocationNote near={near} />
      </View>

      {asksName ? (
        <AuthField
          label={t('auth.nameLabel')}
          placeholder={t('auth.namePlaceholder')}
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

      <SpotList near={near} options={options} selectedId={selected?.court.id} onPick={pick} />
      {near.kind !== 'waiting' && nearest.length === limit && limit < MAX_SPOTS ? (
        <TextLink tone="light" label={t('homePick.more')} onPress={() => setLimit((l) => Math.min(MAX_SPOTS, l + SPOTS_PAGE))} />
      ) : null}

      <DistrictStrip district={near.kind === 'waiting' ? undefined : district} />
      <SportToggles choices={choices} onToggle={(choice) => setChoices((c) => toggleChoice(c, choice))} />

      {/* The credit sits with the spot list it belongs to, keeping the pinned footer short. */}
      <Text style={[type.caption, { color: colors.muted, textAlign: 'center' }]}>{t('credits.courtData')} {MAP_CREDIT}</Text>
    </ScreenWithFooter>
  );
}

const DISTRICT_HEIGHT = 24;

/** "Your district team": follows the picked spot. Undefined while the spots are still loading. */
function DistrictStrip({ district }: { district: District | undefined }) {
  const t = useT();
  return (
    <View
      accessible
      // On the row, not the name: the name remounts on every change, and a fresh node isn't announced.
      accessibilityLiveRegion="polite"
      accessibilityLabel={district ? t('homePick.teamA11y', { district: district.name }) : t('homePick.teamFinding')}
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
      <Text style={[type.chip, { fontFamily: fonts.bodyBold, color: colors.body }]}>{t('homePick.team')}</Text>
      {district ? (
        <DistrictName key={district.id} district={district} />
      ) : (
        <View style={{ width: 96, height: DISTRICT_HEIGHT / 2, borderRadius: radius.pill, backgroundColor: colors.track }} />
      )}
    </View>
  );
}

/**
 * Fades up each time the team changes (keyed by district). A name that would
 * wrap ("Thalkirchen-Obersendling-Forstenried-Fürstenried-Solln") switches to
 * its short form instead of splitting mid-word.
 */
function DistrictName({ district }: { district: District }) {
  const [tooLong, setTooLong] = useState(false);
  return (
    <Animate
      loop={false}
      duration={motion.enter}
      easing="ease-out"
      keyframes={{
        from: { opacity: 0, transform: [{ translateY: 6 }] },
        to: { opacity: 1, transform: [{ translateY: 0 }] },
      }}
      style={{ flexShrink: 1 }}
    >
      <Text
        numberOfLines={tooLong ? 1 : undefined}
        adjustsFontSizeToFit={tooLong}
        minimumFontScale={0.8}
        onTextLayout={(e) => {
          if (!tooLong && e.nativeEvent.lines.length > 1) setTooLong(true);
        }}
        style={[type.section, { textAlign: 'right', color: colors.primaryText }]}
      >
        {tooLong ? district.short : district.name}
      </Text>
    </Animate>
  );
}

/** "What do you play?": filters the spots. TODO(backend): not saved to the profile yet (it has no sports field). */
function SportToggles({ choices, onToggle }: { choices: ReadonlySet<SportChoice>; onToggle: (choice: SportChoice) => void }) {
  const t = useT();
  return (
    <View style={{ gap: space.sm }}>
      <Text style={[type.eyebrow, { color: colors.muted }]}>{t('homePick.whatDoYouPlay')}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {SPORT_CHOICES.map(({ choice, label }) => (
          <SportToggle key={choice} label={label} on={choices.has(choice)} onPress={() => onToggle(choice)} />
        ))}
      </View>
    </View>
  );
}

type SpotListProps = { near: NearFrom; options: SpotChoice[]; selectedId: string | undefined; onPick: (court: Court) => void };

function SpotList({ near, options, selectedId, onPick }: SpotListProps) {
  const t = useT();
  if (near.kind === 'waiting') return <SpotSkeletons />;
  if (options.length === 0) {
    return <Text style={[type.body, { color: colors.body }]}>{t('homePick.noSpots')}</Text>;
  }
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={t('profile.homeSpot')} style={{ gap: space.snug }}>
      {options.map((option, index) => (
        // Keyed by court: rows that stay don't pop again when the list re-sorts, new ones do.
        <PopIn key={option.court.id} from={0.94} overshoot={1.02} delay={index * ROW_STAGGER_MS}>
          <SpotOption
            name={spotName(option.court)}
            meta={spotMeta(option, near.kind === 'you')}
            sport={option.court.sport}
            selected={option.court.id === selectedId}
            onPress={() => onPick(option.court)}
          />
        </PopIn>
      ))}
    </View>
  );
}

function SpotSkeletons() {
  return (
    <View aria-hidden style={{ gap: space.snug }}>
      {Array.from({ length: SPOTS_PAGE }, (_, i) => (
        <SpotOptionSkeleton key={i} index={i} />
      ))}
    </View>
  );
}

/** Says whose "near" the list means, and offers to turn location on. */
function LocationNote({ near }: { near: NearFrom }) {
  const t = useT();
  if (near.kind === 'you') return null;
  if (near.kind === 'waiting') {
    return <Text style={[type.caption, { color: colors.muted }]}>{t('homePick.finding')}</Text>;
  }
  if (!near.final) {
    return <Text style={[type.caption, { color: colors.muted }]}>{t('homePick.stillFinding')}</Text>;
  }
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.sm }}>
      <Text style={[type.caption, { color: colors.muted }]}>{t('homePick.nearCentre')}</Text>
      <TextLink tone="light" label={t('homePick.useLocation')} onPress={() => void requestLocation()} />
    </View>
  );
}
