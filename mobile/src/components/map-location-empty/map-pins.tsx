/**
 * Map pins from design "3 Map": a round pin with the number of people there,
 * in the colour of the district holding the spot (purple when nobody holds it),
 * with a pointer underneath. Empty spots are white with a "0".
 *
 * On the phone map these are drawn only for spots with people, a holding
 * district, or the selected one (React views are slow to draw). Quiet spots and
 * clusters are pre-rendered images in the sport's colour (scripts/make-map-dots.mjs,
 * components/map-images.ts), not the design's white "0" pins and pill-shaped groups.
 */
import { Text, View } from 'react-native';

import { Float } from '@/components/motion';
import type { DistrictId } from '@/features/districts/districts';
import { chunky, colors, fonts, space, teamColor } from '@/theme/tokens';

/** Room above the pin for the selected pin's bob (cpPin, 7 px). */
const BOB_ROOM = 8;
/** Room below for the pointer tip and the chunky shadow. */
const PAD_BOTTOM = 4;
const RING = 4;
const EMPTY_SIZE = 40;
/** Live pins grow with the people there: 1 → 43, 2 → 46, 4+ → 52; selected +4 (design: 44, 46, 56). */
const LIVE_BASE = 40;
const PER_PERSON = 3;
const LIVE_MAX = 52;
const SELECTED_BOOST = 4;
const BIG_PIN = 52;

type Look = { fill: string; ring: string; text: string; shadow?: string };

function lookOf(live: number, district: DistrictId | undefined): Look {
  if (live === 0) {
    // Empty: white with a ring; the ring takes the team colour when a district holds the spot.
    return { fill: colors.card, ring: district === undefined ? colors.outline : teamColor(district).fill, text: colors.muted };
  }
  if (district === undefined) return { fill: colors.primary, ring: colors.card, text: colors.inverse, shadow: colors.primaryShadow };
  const team = teamColor(district);
  return { fill: team.fill, ring: colors.card, text: team.text, shadow: team.shadow };
}

function pinSize(live: number, selected: boolean): number {
  const base = live === 0 ? EMPTY_SIZE : Math.min(LIVE_BASE + PER_PERSON * live, LIVE_MAX);
  return selected ? base + SELECTED_BOOST : base;
}

type Geometry = { size: number; pointer: number; overlap: number; height: number; anchorY: number };

function geometryOf(live: number, selected: boolean): Geometry {
  const size = pinSize(live, selected);
  if (live === 0) {
    const height = BOB_ROOM + size + PAD_BOTTOM;
    return { size, pointer: 0, overlap: 0, height, anchorY: (BOB_ROOM + size / 2) / height };
  }
  const pointer = size >= BIG_PIN ? 14 : 12;
  const overlap = Math.round(pointer * 0.65);
  const height = BOB_ROOM + size + (pointer - overlap) + PAD_BOTTOM;
  // The rotated square's tip: its centre plus half its diagonal.
  const tip = BOB_ROOM + size - overlap + pointer / 2 + pointer * Math.SQRT1_2;
  return { size, pointer, overlap, height, anchorY: tip / height };
}

/** Where the marker touches the map: the pointer's tip, or the centre of an empty pin (Google Maps: `anchor`). */
export function pinAnchor(live: number, selected: boolean): { x: number; y: number } {
  return { x: 0.5, y: geometryOf(live, selected).anchorY };
}

/** The same point for Apple Maps, which centres the view on the coordinate and takes an offset in points (`centerOffset`). */
export function pinCenterOffset(live: number, selected: boolean): { x: number; y: number } {
  const g = geometryOf(live, selected);
  return { x: 0, y: -(g.anchorY - 0.5) * g.height };
}

type SpotPinProps = {
  live: number;
  /** District holding the spot this week, if any. */
  district: DistrictId | undefined;
  selected: boolean;
};

export function SpotPin({ live, district, selected }: SpotPinProps) {
  const look = lookOf(live, district);
  const g = geometryOf(live, selected);
  const depth = g.size >= BIG_PIN ? 5 : 4;
  const pin = (
    <View style={{ alignItems: 'center' }}>
      <View
        style={{
          width: g.size,
          height: g.size,
          borderRadius: g.size / 2,
          backgroundColor: look.fill,
          borderWidth: RING,
          borderColor: look.ring,
          boxShadow: look.shadow ? chunky(depth, look.shadow) : undefined,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text
          allowFontScaling={false}
          style={{
            fontFamily: fonts.heading,
            fontSize: Math.ceil(g.size * 0.4),
            color: look.text,
            fontVariant: ['tabular-nums'],
            includeFontPadding: false,
          }}
        >
          {live}
        </Text>
      </View>
      {g.pointer > 0 ? (
        <View
          style={{
            width: g.pointer,
            height: g.pointer,
            marginTop: -g.overlap,
            backgroundColor: look.fill,
            transform: [{ rotate: '45deg' }],
          }}
        />
      ) : null}
    </View>
  );
  return (
    <View style={{ height: g.height, paddingTop: BOB_ROOM, paddingHorizontal: space.xxs, alignItems: 'center' }}>
      {selected ? (
        <Float distance={7} duration={1400}>
          {pin}
        </Float>
      ) : (
        pin
      )}
    </View>
  );
}

/** `#RRGGBB` token → `rgba()` with the given opacity, for translucent map shapes. */
export function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/**
 * Heat around spots where people are now: stacked translucent `live` circles,
 * sized in metres so busy spots stay visible zoomed out over the whole city.
 */
export const HEAT_RINGS = [
  { scale: 1, color: withAlpha(colors.live, 0.14) },
  { scale: 0.62, color: withAlpha(colors.live, 0.2) },
  { scale: 0.32, color: withAlpha(colors.live, 0.28) },
] as const;

export function heatRadius(people: number): number {
  return Math.min(120 + 70 * people, 600);
}
