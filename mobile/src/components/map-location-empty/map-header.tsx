/**
 * Top of design "3 Map": the search field ("Search spots") and the filter
 * chips, floating over the map. While you type, the nearest matches drop down
 * under the field; every match also stays on the map.
 */
import { useEffect, useMemo, useRef, useState, type Ref } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chip } from '@/components/chip';
import { Icon } from '@/components/icon';
import { MAX_CONTENT_WIDTH } from '@/components/screen';
import { BackButton } from '@/components/screen-header';
import { tap } from '@/components/tap';
import { courtTitle } from '@/features/courts/format';
import { spotDetails, toggleSport, type SpotFilters } from '@/features/courts/map-spots';
import { MUNICH_CENTER } from '@/features/courts/nearby';
import { distanceMeters, type Court, type Sport } from '@/features/courts/osm';
import { sportLabel, useT } from '@/features/i18n';
import type { LatLon } from '@/features/location/use-location';
import { colors, fonts, radius, shadow, space, touch, type } from '@/theme/tokens';

const SEARCH_HEIGHT = 52;
/** Rows in the drop-down; "Show all N on the map" covers the rest. */
const MAX_SUGGESTIONS = 5;
/**
 * On web the field loses focus on mouse-down, before a suggestion's click
 * lands; closing the drop-down a moment later lets that click through.
 */
const BLUR_GRACE_MS = 200;
/** On web the "map" is a list that scrolls under the header, so the header gets the map's colour behind it. */
const BACKDROP = process.env.EXPO_OS === 'web' ? colors.mapBg : undefined;

type Props = {
  query: string;
  onQuery: (query: string) => void;
  filters: SpotFilters;
  onFilters: (filters: SpotFilters) => void;
  /** Sports that have spots, for the chips. */
  sports: Sport[];
  /** Spots per sport (before filtering), read out with each sport chip. */
  sportCounts: Map<Sport, number>;
  /** Shows the "My spots" chip. */
  hasJoined: boolean;
  /** Spots matching the search and filters. */
  matches: Court[];
  from: LatLon | null;
  onPick: (court: Court) => void;
  onShowAll: () => void;
  inputRef: Ref<TextInputInstance>;
  /** Height of the field and chips, so the map keeps its centre below them. */
  onHeight: (height: number) => void;
  /**
   * Guests: a back button (to Welcome) next to the search field, and no filter
   * chips; they only look around.
   */
  onBack?: () => void;
};

export function MapHeader({
  query,
  onQuery,
  filters,
  onFilters,
  sports,
  sportCounts,
  hasJoined,
  matches,
  from,
  onPick,
  onShowAll,
  inputRef,
  onHeight,
  onBack,
}: Props) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const [typing, setTyping] = useState(false);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => clearTimer(blurTimer.current), []);
  const top = insets.top + space.md;
  const open = typing && query.trim() !== '';

  return (
    <>
      <View
        pointerEvents="box-none"
        onLayout={(e) => onHeight(e.nativeEvent.layout.height)}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, paddingTop: top, gap: space.snug, backgroundColor: BACKDROP }}
      >
        <View
          style={{
            paddingHorizontal: space.gutter,
            width: '100%',
            maxWidth: MAX_CONTENT_WIDTH,
            alignSelf: 'center',
            flexDirection: 'row',
            alignItems: 'center',
            gap: space.snug,
          }}
        >
          {onBack ? <BackButton label={t('map.backWelcome')} onPress={onBack} /> : null}
          <View style={{ flex: 1 }}>
            <SearchField
              query={query}
              onQuery={onQuery}
              inputRef={inputRef}
              onFocus={() => {
                clearTimer(blurTimer.current);
                setTyping(true);
              }}
              onBlur={() => {
                blurTimer.current = setTimeout(() => setTyping(false), BLUR_GRACE_MS);
              }}
              onSubmit={onShowAll}
            />
          </View>
        </View>
        {onBack ? null : (
          <FilterChips filters={filters} onFilters={onFilters} sports={sports} sportCounts={sportCounts} hasJoined={hasJoined} />
        )}
      </View>

      {open ? (
        // Full-screen layer so the drop-down's rows get touches on Android (they'd be outside a smaller parent).
        <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
          <View
            style={{
              marginTop: top + SEARCH_HEIGHT + space.sm,
              paddingHorizontal: space.gutter,
              width: '100%',
              maxWidth: MAX_CONTENT_WIDTH,
              alignSelf: 'center',
            }}
          >
            <Suggestions query={query} matches={matches} from={from} onPick={onPick} onShowAll={onShowAll} />
          </View>
        </View>
      ) : null}
    </>
  );
}

function clearTimer(timer: ReturnType<typeof setTimeout> | null) {
  if (timer) clearTimeout(timer);
}

type FieldProps = {
  query: string;
  onQuery: (query: string) => void;
  inputRef: Ref<TextInputInstance>;
  onFocus: () => void;
  onBlur: () => void;
  onSubmit: () => void;
};

function SearchField({ query, onQuery, inputRef, onFocus, onBlur, onSubmit }: FieldProps) {
  const t = useT();
  return (
    <View
      style={{
        height: SEARCH_HEIGHT,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.snug,
        paddingLeft: space.lg,
        paddingRight: space.xs,
        borderRadius: radius.xl,
        borderCurve: 'continuous',
        backgroundColor: colors.card,
        boxShadow: shadow.float,
      }}
    >
      <Icon name="search" size={22} color={colors.muted} />
      <TextInput
        ref={inputRef}
        value={query}
        onChangeText={onQuery}
        onFocus={onFocus}
        onBlur={onBlur}
        onSubmitEditing={onSubmit}
        accessibilityLabel={t('map.search')}
        // The design says "a park or street"; there's no street search (no geocoder), districts work.
        placeholder={t('map.searchPlaceholder')}
        placeholderTextColor={colors.muted}
        returnKeyType="search"
        autoCorrect={false}
        style={[type.body, { flex: 1, minWidth: 0, height: '100%', fontFamily: fonts.bodyBold, color: colors.text }]}
      />
      {query ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('map.clearSearch')}
          onPress={() => {
            tap();
            onQuery('');
          }}
          style={{ width: touch, height: touch, alignItems: 'center', justifyContent: 'center' }}
        >
          <View style={{ transform: [{ rotate: '45deg' }] }}>
            <Icon name="plus" size={20} color={colors.muted} />
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}

type ChipsProps = {
  filters: SpotFilters;
  onFilters: (filters: SpotFilters) => void;
  sports: Sport[];
  sportCounts: Map<Sport, number>;
  hasJoined: boolean;
};

/** Every chip toggles on its own; several sports can be on at once (none on = all sports). */
function FilterChips({ filters, onFilters, sports, sportCounts, hasJoined }: ChipsProps) {
  const t = useT();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      // Bottom padding keeps the chips' shadows from being clipped.
      contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.gutter, paddingBottom: space.xs }}
    >
      <Chip label={t('map.liveNow')} selected={filters.liveOnly} onPress={() => onFilters({ ...filters, liveOnly: !filters.liveOnly })} />
      {hasJoined ? (
        <Chip label={t('map.mySpots')} selected={filters.mineOnly} onPress={() => onFilters({ ...filters, mineOnly: !filters.mineOnly })} />
      ) : null}
      {sports.map((sport) => (
        <Chip
          key={sport}
          label={sportLabel(sport)}
          accessibilityLabel={t('map.sportChip', { sport: sportLabel(sport), count: sportCounts.get(sport) ?? 0 })}
          selected={filters.sports.includes(sport)}
          onPress={() => onFilters(toggleSport(filters, sport))}
        />
      ))}
    </ScrollView>
  );
}

type SuggestionsProps = { query: string; matches: Court[]; from: LatLon | null; onPick: (court: Court) => void; onShowAll: () => void };

function Suggestions({ query, matches, from, onPick, onShowAll }: SuggestionsProps) {
  const t = useT();
  const nearest = useMemo(() => {
    const origin = from ?? MUNICH_CENTER;
    // Measured once per court, not inside the comparator (n log n haversines over every match).
    return matches
      .map((court) => ({ court, meters: distanceMeters(origin.lat, origin.lon, court.lat, court.lon) }))
      .sort((a, b) => a.meters - b.meters)
      .slice(0, MAX_SUGGESTIONS)
      .map(({ court }) => court);
  }, [matches, from]);

  return (
    <View
      style={{
        backgroundColor: colors.card,
        borderRadius: radius.xl,
        borderCurve: 'continuous',
        boxShadow: shadow.float,
        paddingVertical: space.xs,
        overflow: 'hidden',
      }}
    >
      {nearest.map((court) => (
        <Pressable
          key={court.id}
          accessibilityRole="button"
          accessibilityHint={t('map.showSpotHint')}
          onPress={() => {
            tap();
            onPick(court);
          }}
          style={({ pressed }) => ({
            minHeight: touch + space.md,
            justifyContent: 'center',
            paddingHorizontal: space.lg,
            paddingVertical: space.sm,
            backgroundColor: pressed ? colors.primarySoft : colors.card,
          })}
        >
          <Text style={[type.label, { color: colors.text }]} numberOfLines={1}>
            {courtTitle(court)}
          </Text>
          <Text style={[type.caption, { color: colors.muted }]} numberOfLines={1}>
            {spotDetails(court, from)}
          </Text>
        </Pressable>
      ))}
      {matches.length === 0 ? (
        <Text style={[type.caption, { color: colors.muted, paddingHorizontal: space.lg, paddingVertical: space.md }]}>
          {t('map.noSuggestions', { query: query.trim() })}
        </Text>
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            tap();
            onShowAll();
          }}
          style={({ pressed }) => ({
            minHeight: touch,
            justifyContent: 'center',
            paddingHorizontal: space.lg,
            borderTopWidth: 1,
            borderTopColor: colors.divider,
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Text style={[type.chip, { color: colors.primaryText }]}>
            {t('map.showAll', { count: matches.length })}
          </Text>
        </Pressable>
      )}
    </View>
  );
}
