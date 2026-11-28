import Svg, { Ellipse } from 'react-native-svg';

/**
 * Flat ellipse under an illustration (CSS `border-radius: 50%` on a wide box,
 * which RN can't draw: its radius makes a pill, not an ellipse). Decorative:
 * the illustration around it is hidden from screen readers.
 */
export function FloorShadow({ width, height, color }: { width: number; height: number; color: string }) {
  return (
    <Svg width={width} height={height} pointerEvents="none">
      <Ellipse cx={width / 2} cy={height / 2} rx={width / 2} ry={height / 2} fill={color} />
    </Svg>
  );
}
