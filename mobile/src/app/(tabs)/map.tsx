/**
 * Design "3 Map": every spot on the map (grouped when zoomed out), search,
 * filter chips, and a card for the selected spot with check-in and directions.
 * With nothing selected, "N playing now" opens the list of where people are
 * playing (it follows the filters). Without a map (web, APK without a Google Maps key) it's a list (court-list.tsx).
 * Opened with `?court=<id>` it shows that spot; with `?sport=<sport>` it starts filtered on that sport
 * (Home's sport cards); with `?search=1` it focuses the search ("Location is off").
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Text, View, type TextInputInstance } from 'react-native';

import { Toast } from '@/components/banner';
import { CourtMap, type FocusTarget, type MapFocus } from '@/components/court-map';
import { IconButton } from '@/components/icon-button';
import { useLocationGate, useOfferLocationOnce } from '@/components/map-location-empty/hooks';
import { MapHeader } from '@/components/map-location-empty/map-header';
import { NothingMatches, PlayingNowList, PlayingNowPill, RequestNudge } from '@/components/map-location-empty/map-overlays';
import { SpotSheet } from '@/components/map-location-empty/spot-sheet';
import { MAX_CONTENT_WIDTH, Screen } from '@/components/screen';
import { TAB_BAR_HEIGHT, useTabBarInset } from '@/components/tab-bar';
import { useIsGuest } from '@/features/auth/session';
import { useHolders } from '@/features/coins/hooks';
import { useAccessByCourt, useLiveCounts, useMyCommunities } from '@/features/community/store';
import {
  countBySport,
  isFiltered,
  liveSpots,
  NO_FILTERS,
  nothingMatchesMessage,
  peopleAt,
  sportsOnMap,
  visibleSpots,
  type SpotFilters,
} from '@/features/courts/map-spots';
import { MUNICH_CENTER } from '@/features/courts/nearby';
import { MAP_CREDIT, type Court } from '@/features/courts/osm';
import { isSport } from '@/features/courts/sports';
import { useCourts } from '@/features/courts/use-courts';
import { HAS_MAP } from '@/features/courts/map-support';
import { useT } from '@/features/i18n';
import { useUserLocation } from '@/features/location/use-location';
import { colors, radius, space, type } from '@/theme/tokens';

/** The map credit is a corner caption, smaller than `type.caption`. */
const CREDIT_FONT_SIZE = 10;
const CREDIT_LINE_HEIGHT = 13;

/** A guest's way out of the map: back to Welcome (log in, register). */
const leaveGuestMap = () => router.replace('/welcome');

export default function MapScreen() {
  const t = useT();
  const tabBarInset = useTabBarInset();
  const guest = useIsGuest();
  const params = useLocalSearchParams<{ court?: string; search?: string; sport?: string }>();
  const { data: courts = [] } = useCourts();
  const liveCounts = useLiveCounts();
  const access = useAccessByCourt(courts);
  const joined = useMyCommunities();
  const holders = useHolders();
  const position = useUserLocation();
  const gate = useLocationGate();
  useOfferLocationOnce(gate);

  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<SpotFilters>(NO_FILTERS);
  const [selectedId, setSelectedId] = useState<string | undefined>();
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const [liveListOpen, setLiveListOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const hideToast = useCallback(() => setToast(null), []);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [bottomHeight, setBottomHeight] = useState(0);
  const searchRef = useRef<TextInputInstance>(null);

  // Typing stays responsive: the search over every court runs at low priority, behind the keystroke.
  const searched = useDeferredValue(query);
  const visible = useMemo(
    () => visibleSpots(courts, { filters, query: searched, liveCounts, joined, access }),
    [courts, filters, searched, liveCounts, joined, access],
  );
  const sports = useMemo(() => sportsOnMap(courts), [courts]);
  const sportCounts = useMemo(() => countBySport(courts), [courts]);
  // Without your position the list is sorted by distance from the city centre.
  const playingSpots = useMemo(() => liveSpots(visible, liveCounts, position ?? MUNICH_CENTER), [visible, liveCounts, position]);
  const selected = selectedId === undefined ? undefined : courts.find((c) => c.id === selectedId);

  // Stable, so the map's memoized markers don't all re-render when this screen does.
  const select = useCallback((court: Court) => {
    setLiveListOpen(false);
    setSelectedId(court.id);
  }, []);
  const deselect = useCallback(() => {
    Keyboard.dismiss();
    setLiveListOpen(false);
    setSelectedId(undefined);
  }, []);

  const fly = (target: FocusTarget) => setFocus((current) => ({ ...target, key: (current?.key ?? 0) + 1 }));
  const show = (court: Court) => {
    setLiveListOpen(false);
    setSelectedId(court.id);
    fly({ kind: 'point', lat: court.lat, lon: court.lon });
  };

  // Opened with a spot, e.g. "Go there" on "Nobody here yet": show it once per navigation
  // (React's "adjust state when a prop changes" pattern, no effect needed).
  const [openedCourtParam, setOpenedCourtParam] = useState<string | undefined>();
  if (params.court !== openedCourtParam) {
    setOpenedCourtParam(params.court);
    const court = params.court ? courts.find((c) => c.id === params.court) : undefined;
    if (court) show(court);
  }
  // Clear the param so the same spot can be opened again later.
  useEffect(() => {
    if (params.court) router.setParams({ court: undefined });
  }, [params.court]);

  // Opened from a sport card on Home: start on that sport alone, same pattern as `court`.
  const [appliedSportParam, setAppliedSportParam] = useState<string | undefined>();
  if (params.sport !== appliedSportParam) {
    setAppliedSportParam(params.sport);
    if (isSport(params.sport)) {
      setFilters({ ...NO_FILTERS, sports: [params.sport] });
      setQuery('');
      setSelectedId(undefined);
    }
  }
  useEffect(() => {
    if (params.sport) router.setParams({ sport: undefined });
  }, [params.sport]);

  // "Search for a spot by name" on "Location is off".
  useEffect(() => {
    if (params.search !== '1') return;
    searchRef.current?.focus();
    router.setParams({ search: undefined });
  }, [params.search]);

  const onLocate = () => {
    if (position) fly({ kind: 'point', lat: position.lat, lon: position.lon });
    else if (gate === 'off') router.push('/location-off');
    else setToast(t('map.stillLocating'));
  };

  const clearFilters = () => {
    setFilters(NO_FILTERS);
    setQuery('');
  };

  const bottomCard = () => {
    if (selected) {
      return (
        <SpotSheet
          key={selected.id}
          court={selected}
          live={liveCounts.get(selected.id) ?? 0}
          heldBy={holders.get(selected.id)?.district}
          from={position}
          onNotify={setToast}
        />
      );
    }
    if (visible.length === 0 && isFiltered(filters, searched)) {
      return <NothingMatches message={nothingMatchesMessage(filters, searched)} onClear={clearFilters} />;
    }
    if (playingSpots.length > 0) {
      return (
        <>
          {liveListOpen ? <PlayingNowList spots={playingSpots} onPick={(spot) => show(spot.court)} /> : null}
          <PlayingNowPill people={peopleAt(playingSpots)} open={liveListOpen} onPress={() => setLiveListOpen((open) => !open)} />
        </>
      );
    }
    return null;
  };

  // Searching uses the top of the screen; one floating list at a time.
  const onQuery = (text: string) => {
    setLiveListOpen(false);
    setQuery(text);
  };

  return (
    <Screen tone="map" padded={false}>
      <CourtMap
        courts={visible}
        liveCounts={liveCounts}
        holders={holders}
        joined={joined}
        selectedId={selectedId}
        onSelect={select}
        onDeselect={deselect}
        userLocation={position}
        focus={focus}
        chrome={{ top: headerHeight, bottom: tabBarInset }}
        sheetHeight={bottomHeight + space.md}
      />

      <MapHeader
        query={query}
        onQuery={onQuery}
        filters={filters}
        onFilters={setFilters}
        sports={sports}
        sportCounts={sportCounts}
        hasJoined={joined.size > 0}
        matches={visible}
        from={position}
        onPick={(court) => {
          Keyboard.dismiss();
          show(court);
        }}
        onShowAll={() => {
          Keyboard.dismiss();
          if (visible.length > 0) fly({ kind: 'fit', points: visible });
        }}
        inputRef={searchRef}
        onHeight={setHeaderHeight}
        onBack={guest ? leaveGuestMap : undefined}
      />

      {/* Floats above the tab bar: attribution and "Centre on my location", then the spot's card. */}
      <View
        pointerEvents="box-none"
        onLayout={(e) => setBottomHeight(e.nativeEvent.layout.height)}
        onAccessibilityEscape={() => setSelectedId(undefined)}
        style={{ position: 'absolute', left: 0, right: 0, bottom: tabBarInset + space.md, gap: space.md }}
      >
        <View
          pointerEvents="box-none"
          style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: space.md, paddingHorizontal: space.gutter }}
        >
          <View
            pointerEvents="none"
            style={{ flexShrink: 1, backgroundColor: colors.mapBg, borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: space.xxs }}
          >
            {/* One small line: shrinks a little rather than wrap on narrow phones. */}
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={[type.caption, { fontSize: CREDIT_FONT_SIZE, lineHeight: CREDIT_LINE_HEIGHT, color: colors.muted }]}
            >
              {MAP_CREDIT}
            </Text>
          </View>
          {HAS_MAP ? (
            <IconButton icon="locate" accessibilityLabel={t('map.centre')} variant="float" size={50} iconSize={24} onPress={onLocate} />
          ) : null}
        </View>
        <View
          pointerEvents="box-none"
          style={{ gap: space.md, paddingHorizontal: space.md, width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' }}
        >
          <RequestNudge />
          {bottomCard()}
        </View>
      </View>

      {toast ? <Toast message={toast} onHide={hideToast} bottom={guest ? 0 : TAB_BAR_HEIGHT} /> : null}
    </Screen>
  );
}
