import { useColorScheme } from 'react-native';

/**
 * Design tokens.
 *
 * Base is cool concrete grey (public courts are asphalt and concrete, not
 * paper). Sports carry their own colours (see features/courts/sports.ts).
 * Munich gold is reserved for one thing only: "live", meaning people are
 * at a court right now. Don't use it for anything else, or it stops meaning that.
 */
const light = {
  bg: '#EDEFEC',
  card: '#FFFFFF',
  line: '#D5DAD5',
  text: '#14181C',
  muted: '#5C656C',
  inverse: '#FFFFFF',
  primary: '#14181C',
  live: '#F2B705',
  onLive: '#14181C',
  danger: '#C2362B',
  good: '#2E7D4F',
};

const dark: typeof light = {
  bg: '#0F1214',
  card: '#1A1E21',
  line: '#2B3034',
  text: '#ECEFEC',
  muted: '#98A1A8',
  inverse: '#14181C',
  primary: '#ECEFEC',
  live: '#F2B705',
  onLive: '#14181C',
  danger: '#FF6B5E',
  good: '#5CC98A',
};

export type Tokens = typeof light;

export const radius = { sm: 10, md: 16, lg: 24, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

export const type = {
  title: { fontSize: 28, fontWeight: '800', letterSpacing: -0.6 },
  heading: { fontSize: 20, fontWeight: '700', letterSpacing: -0.3 },
  body: { fontSize: 16, fontWeight: '400' },
  label: { fontSize: 14, fontWeight: '600' },
  small: { fontSize: 13, fontWeight: '500' },
} as const;

export function useTokens(): Tokens {
  return useColorScheme() === 'dark' ? dark : light;
}
