import type { TextStyle } from 'react-native';

/**
 * Design tokens for the "Come Play" look: purple surfaces, orange for coins and
 * calls to action, chunky solid offset shadows, Fredoka headings, Nunito body.
 * Every colour, size and shadow in the app comes from here.
 *
 * `live*` tokens mean one thing only: people are at a court right now (live
 * dot, "4 here now", live pins and heat). The design also uses the same teal as
 * decoration (avatars, the ping-pong table); that goes through `mint`, never
 * `live`, so the meaning of `live` stays searchable and intact.
 *
 * The design is light-only, so there is one palette for both colour schemes.
 */
export const colors = {
  // Surfaces
  bg: '#F5F2FF',
  card: '#FFFFFF',
  mapBg: '#ECE7FB',
  /** Deep purple screens: welcome, match request, nobody here yet. */
  night: '#35238F',
  /** Circles, pills and back buttons on `night`. */
  nightRaised: '#432FA8',
  /** Progress tracks and floor shadows on `night`. */
  nightSunken: '#2A1B78',
  /** The intro's inactive step dots on `night`. */
  nightDot: '#6A58C9',

  // Ink
  text: '#251C4D',
  /** Paragraphs on light screens. */
  body: '#4F4775',
  muted: '#645C8A',
  inverse: '#FFFFFF',
  /** Secondary text on `primary` and `night`. */
  onNightMuted: '#E3DBFF',
  /** Dims the screen behind a dialog. Ink at 35 %. */
  scrim: 'rgba(37, 28, 77, 0.35)',

  // Purple
  primary: '#6C4CF1',
  /** Tiles inside primary cards, active tab text, icon strokes. */
  primaryDeep: '#5A3BE0',
  primaryShadow: '#4E33C4',
  /** Purple text on light backgrounds: links, chip text. */
  primaryText: '#4A2FC7',
  /** Active tab, soft chips, icon tiles. */
  primarySoft: '#EFEAFF',
  /** Your avatar, outlines on `night`, decorations. */
  lilac: '#8F7BFF',
  /** Outline buttons on light, switch off, empty map pin ring. */
  outline: '#BDB3E6',
  /** Progress ring and bar tracks, segmented control background. */
  track: '#E4DEFA',
  /** Card shadows and hairlines on light screens. */
  line: '#E1DAF8',
  divider: '#F0ECFC',
  /** Shadow under controls floating on the map. */
  floatShadow: '#D8D0F5',
  tabShadow: '#E9E3FB',
  /** Shadow under white buttons on `night`. */
  whiteShadow: '#BFB2F5',

  // Orange: coins and calls to action
  orange: '#FFA63D',
  orangeShadow: '#D97B1E',
  /** Coin rim. */
  orangeDeep: '#E8872A',
  orangeLight: '#FFC98A',
  orangeSoft: '#FFF0DC',
  onOrangeSoft: '#7A3E06',
  /** "ball" in the Meetball wordmark: the logo's orange, deepened to read on light screens (3.6:1). */
  brandBallOnLight: '#D2560F',
  /** "Waiting", "12 days left". */
  amber: '#9A4F0A',
  coinStar: '#FFE2B8',

  // Live: people are at a court right now. Nothing else.
  live: '#3ED6C4',
  onLive: '#082F2A',
  liveSoft: '#E6FAF7',
  onLiveSoft: '#0A6E63',

  // Teal as decoration and success (not "live")
  mint: '#3ED6C4',
  mintShadow: '#1FA897',
  /** Pale teal panels and tiles: "Nobody loses anything", quest tiles, the other player's stepper. */
  mintSoft: '#E6FAF7',
  teal: '#17B5A2',
  tealDeep: '#0A6E63',
  onTeal: '#082F2A',
  good: '#0A6E63',

  // Coral
  coral: '#FF5D73',
  coralDeep: '#E0405A',
  coralSoft: '#FFE3E7',
  /** Other players' avatars, onboarding steps. */
  pink: '#FF9CAA',
  /** Other players' avatars. Same colour as the map's `water`, a different meaning. */
  sky: '#BFE0FA',
  /** Unread dot on the bell. */
  alert: '#FF5D73',
  danger: '#A3212C',

  // Map base
  park: '#CDEFE3',
  parkText: '#0A6E63',
  water: '#BFE0FA',
  waterText: '#1E5C92',
  road: '#FFFFFF',
  you: '#2563EB',
  youHalo: '#3B82F6',
} as const;

/** Colours used only inside illustrations (balls, paddle, cloud, search pin). */
export const art = {
  ballShade: '#D9D2F5',
  basketball: '#FF8A3D',
  basketballShade: '#E96F22',
  basketballLines: '#7A3210',
  paddleHandle: '#F4D9A6',
  paddleHandleShade: '#DDB978',
  pinShade: '#A396DB',
  peach: '#FFEBD2',
} as const;

/**
 * Team colours for districts on the map (pin fill, its chunky shadow, the
 * number on it). Pick with `teamColor(districtId)`.
 */
export const teamColors = [
  { fill: colors.primary, shadow: colors.primaryShadow, text: colors.inverse },
  { fill: colors.orange, shadow: colors.orangeShadow, text: colors.text },
  { fill: colors.teal, shadow: colors.tealDeep, text: colors.onTeal },
  { fill: colors.coral, shadow: colors.coralDeep, text: colors.text },
] as const;

export type TeamColor = (typeof teamColors)[number];

export function teamColor(districtId: number): TeamColor {
  return teamColors[Math.abs(districtId) % teamColors.length];
}

export type Tokens = typeof colors;

/** Kept for existing screens; the design is light-only, so this is always `colors`. */
export function useTokens(): Tokens {
  return colors;
}

/** Font family names as registered by `useFonts` in the root layout. */
export const fonts = {
  heading: 'Fredoka_600SemiBold',
  headingBold: 'Fredoka_700Bold',
  body: 'Nunito_600SemiBold',
  bodyBold: 'Nunito_700Bold',
  bodyHeavy: 'Nunito_800ExtraBold',
  /** The "Meetball" wordmark: rounded and leaning forward, like the ball in motion. Only for the brand name. */
  brand: 'Nunito_900Black_Italic',
} as const;

/**
 * Type scale. Custom fonts carry their own weight, so styles set `fontFamily`
 * and never `fontWeight` (Android ignores weight on a single-face family).
 */
export const type = {
  // Fredoka headings
  display: { fontFamily: fonts.heading, fontSize: 36, lineHeight: 40 },
  /** "+35 coins" on the result screen. */
  coins: { fontFamily: fonts.heading, fontSize: 38, lineHeight: 42 },
  hero: { fontFamily: fonts.heading, fontSize: 34, lineHeight: 40 },
  /** Big headings on Scores do not match and Nobody here yet. */
  headline: { fontFamily: fonts.heading, fontSize: 30, lineHeight: 33 },
  /** Ranks and Offline headings. */
  titleLarge: { fontFamily: fonts.heading, fontSize: 28, lineHeight: 32 },
  title: { fontFamily: fonts.heading, fontSize: 27, lineHeight: 31 },
  /** Titles next to a back button (Profile, Notifications) and Location is off. */
  titleSmall: { fontFamily: fonts.heading, fontSize: 26, lineHeight: 30 },
  /** "How did it go?" and the request countdown. */
  headingLarge: { fontFamily: fonts.heading, fontSize: 24, lineHeight: 28 },
  heading: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 27 },
  section: { fontFamily: fonts.heading, fontSize: 19, lineHeight: 24 },
  subhead: { fontFamily: fonts.heading, fontSize: 17, lineHeight: 22 },
  /** Big call-to-action labels. */
  cta: { fontFamily: fonts.heading, fontSize: 20, lineHeight: 24 },
  /** Score digits on the result screen. */
  score: { fontFamily: fonts.heading, fontSize: 60, lineHeight: 62 },
  /** Score digits on the entry cards of Scores do not match. */
  scoreSmall: { fontFamily: fonts.heading, fontSize: 40, lineHeight: 40 },
  stat: { fontFamily: fonts.heading, fontSize: 20, lineHeight: 24 },

  // Nunito body
  lead: { fontFamily: fonts.body, fontSize: 17, lineHeight: 25 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23 },
  button: { fontFamily: fonts.bodyHeavy, fontSize: 16, lineHeight: 20 },
  label: { fontFamily: fonts.bodyHeavy, fontSize: 15, lineHeight: 20 },
  chip: { fontFamily: fonts.bodyHeavy, fontSize: 14, lineHeight: 18 },
  caption: { fontFamily: fonts.bodyBold, fontSize: 13, lineHeight: 18 },
  /** Same as caption; kept for existing screens. */
  small: { fontFamily: fonts.bodyBold, fontSize: 13, lineHeight: 18 },
  tab: { fontFamily: fonts.bodyHeavy, fontSize: 12, lineHeight: 16 },
  eyebrow: { fontFamily: fonts.bodyHeavy, fontSize: 12, lineHeight: 16, letterSpacing: 1, textTransform: 'uppercase' },
} as const satisfies Record<string, TextStyle>;

export const radius = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 20,
  xxl: 22,
  card: 24,
  /** The tab bar's top corners and the profile card. */
  panel: 26,
  sheet: 28,
  hero: 32,
  pill: 999,
} as const;

export const space = {
  xxs: 2,
  xs: 4,
  /** Inside the Ranks segmented control. */
  slim: 5,
  tight: 6,
  sm: 8,
  snug: 10,
  md: 12,
  cozy: 14,
  lg: 16,
  roomy: 18,
  /** Side padding of a screen. */
  gutter: 20,
  /** Match request's section gap; Location is off card's sides. */
  airy: 22,
  xl: 24,
  /** Top padding of a design screen, below the status bar. */
  frame: 26,
  xxl: 32,
} as const;

/** Minimum size of anything tappable. */
export const touch = 44;

/** Solid offset "3D" shadow: CSS `0 <depth>px 0 <color>`. */
export function chunky(depth: number, color: string): string {
  return `0px ${depth}px 0px ${color}`;
}

/** Inset shade on round shapes (coins, balls): CSS `inset <x>px <y>px 0 <color>`. */
export function insetShade(x: number, y: number, color: string): string {
  return `inset ${x}px ${y}px 0px ${color}`;
}

export const shadow = {
  /** Rows, back buttons, small cards on light screens. */
  card: chunky(3, colors.line),
  /** Big cards on light screens. */
  cardRaised: chunky(5, colors.line),
  /** Search, chips and buttons floating on the map. */
  float: chunky(4, colors.floatShadow),
  sheet: chunky(6, colors.floatShadow),
  primary: chunky(6, colors.primaryShadow),
  primarySmall: chunky(4, colors.primaryShadow),
  orange: chunky(6, colors.orangeShadow),
  orangeSmall: chunky(4, colors.orangeShadow),
  white: chunky(6, colors.whiteShadow),
  tabBar: chunky(-4, colors.tabShadow),
} as const;

export const motion = {
  /** Enter animations (pop, slide, fade). */
  enter: 500,
  /** Ambient loops (float, bob). */
  float: 4500,
} as const;
