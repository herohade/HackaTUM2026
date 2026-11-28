import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import { PopIn, SlideIn } from '@/components/motion';
import { MAX_CONTENT_WIDTH } from '@/components/screen';
import { colors, radius, shadow, space } from '@/theme/tokens';

type Props = {
  children: ReactNode;
  /**
   * Distance from the bottom of the screen, e.g. the tab bar height plus a gap.
   * Leave it out to lay the card out in its parent instead (the map puts it in
   * a measured column with the locate button).
   */
  bottom?: number;
  /** "pop" for dialogs like "Location is off"; "slide" (default) for the map's court sheet. */
  entrance?: 'slide' | 'pop';
  style?: StyleProp<ViewStyle>;
};

const FLOATING: ViewStyle = { position: 'absolute', left: space.md, right: space.md };
const IN_FLOW: ViewStyle = { width: '100%' };

/**
 * Bottom-sheet style card over the map: white, big radius, chunky shadow,
 * animates in (cpSheet / cpPop). Not draggable; the design has no drag.
 */
export function SheetCard({ children, bottom, entrance = 'slide', style }: Props) {
  const box: StyleProp<ViewStyle> = [
    bottom === undefined ? IN_FLOW : { ...FLOATING, bottom },
    {
      backgroundColor: colors.card,
      borderRadius: radius.sheet,
      borderCurve: 'continuous',
      padding: space.roomy,
      paddingTop: space.lg,
      gap: space.md,
      boxShadow: shadow.sheet,
      maxWidth: MAX_CONTENT_WIDTH,
      alignSelf: 'center',
    },
    style,
  ];
  if (entrance === 'pop') {
    return (
      <PopIn from={0.8} overshoot={1} duration={400} style={box}>
        {children}
      </PopIn>
    );
  }
  return <SlideIn style={box}>{children}</SlideIn>;
}
