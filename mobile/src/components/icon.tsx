import Svg, { Circle, Path } from 'react-native-svg';

import { colors } from '@/theme/tokens';

/** Icon shapes from the design files (24×24 unless noted). */
type IconDef = {
  paths: readonly string[];
  circles?: readonly (readonly [cx: number, cy: number, r: number])[];
  /** Filled shape instead of a stroked outline. */
  filled?: boolean;
  viewBox?: string;
  strokeWidth?: number;
};

const ICONS = {
  home: { paths: ['M4 11l8-7 8 7v8a1.5 1.5 0 01-1.5 1.5H5.5A1.5 1.5 0 014 19z', 'M9.5 20.5v-6h5v6'] },
  pin: { paths: ['M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11z'], circles: [[12, 10, 2.5]] },
  'pin-off': { paths: ['M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11z', 'M4 4l16 16'] },
  trophy: {
    paths: ['M7 4h10v5a5 5 0 01-10 0z', 'M7 6H4v1.5A3.5 3.5 0 007.5 11M17 6h3v1.5a3.5 3.5 0 01-3.5 3.5M12 14v4M8.5 20.5h7'],
  },
  bell: { paths: ['M6 16V11a6 6 0 0112 0v5l2 2H4zM10 20.5h4'] },
  search: { paths: ['M16 16l4.5 4.5'], circles: [[11, 11, 6.5]] },
  locate: { paths: ['M12 2.5v3.5M12 18v3.5M2.5 12H6M18 12h3.5'], circles: [[12, 12, 6]] },
  directions: { paths: ['M21 3L10 14M21 3l-7 18-4-7-7-4z'] },
  back: { paths: ['M15 5l-7 7 7 7'], strokeWidth: 2.4 },
  check: { paths: ['M5 12.5l4.5 4.5L19 7.5'], strokeWidth: 2.6 },
  star: { paths: ['M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z'], filled: true },
  users: {
    paths: ['M2.5 20c0-3.6 2.9-5.5 6.5-5.5s6.5 1.9 6.5 5.5', 'M16 4.8a3.5 3.5 0 010 6.4M18 14.8c2.2.6 3.5 2.3 3.5 5.2'],
    circles: [[9, 8, 3.5]],
  },
  user: { paths: ['M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7'], circles: [[12, 8, 4]], strokeWidth: 2.4 },
  clock: { paths: ['M12 7.5V12l3 2'], circles: [[12, 12, 8.5]] },
  flag: { paths: ['M5 21V4M5 5h11l-2 4 2 4H5'] },
  recap: { paths: ['M5 4h14v16H5zM9 9h6M9 13h6M9 17h3'] },
  'wifi-off': { paths: ['M3 9c5-4.5 13-4.5 18 0M6.5 13c3.2-2.8 7.8-2.8 11 0M10 17c1.2-1 2.8-1 4 0M4 4l16 16'], strokeWidth: 2.4 },
  plus: { paths: ['M12 5v14M5 12h14'], strokeWidth: 2.6 },
  minus: { paths: ['M5 12h14'], strokeWidth: 2.6 },
  crown: { paths: ['M3 20L1.5 6l7 6L15 2l6.5 10 7-6L27 20z'], filled: true, viewBox: '0 0 30 24' },
} as const satisfies Record<string, IconDef>;

export type IconName = keyof typeof ICONS;

type Props = {
  name: IconName;
  size?: number;
  color?: string;
  /** Outline around filled shapes, e.g. the crown's dark rim. */
  outlineColor?: string;
  strokeWidth?: number;
};

/** Decorative by default (hidden from screen readers); label the button around it instead. */
export function Icon({ name, size = 24, color = colors.text, outlineColor, strokeWidth }: Props) {
  const def: IconDef = ICONS[name];
  const viewBox = def.viewBox ?? '0 0 24 24';
  const [, , w, h] = viewBox.split(' ').map(Number);
  const width = (size * w) / h;
  const stroke = def.filled ? outlineColor : color;
  return (
    <Svg width={width} height={size} viewBox={viewBox} aria-hidden pointerEvents="none">
      {def.paths.map((d) => (
        <Path
          key={d}
          d={d}
          fill={def.filled ? color : 'none'}
          stroke={stroke ?? 'none'}
          strokeWidth={strokeWidth ?? def.strokeWidth ?? (def.filled ? 1.5 : 2.2)}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      {def.circles?.map(([cx, cy, r]) => (
        <Circle
          key={`${cx}-${cy}-${r}`}
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth ?? def.strokeWidth ?? 2.2}
        />
      ))}
    </Svg>
  );
}
