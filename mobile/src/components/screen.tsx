import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, space } from '@/theme/tokens';

/** light: lavender app background. night: the deep purple screens. map: the map's base colour. */
export type ScreenTone = 'light' | 'night' | 'map';

const BACKGROUND: Record<ScreenTone, string> = { light: colors.bg, night: colors.night, map: colors.mapBg };

/** Content never gets wider than this, so tablets and web keep the phone layout readable. */
export const MAX_CONTENT_WIDTH = 560;

type Props = {
  children: ReactNode;
  tone?: ScreenTone;
  /** Scrolls when content is taller than the screen. `marginTop: 'auto'` still pins things to the bottom. */
  scroll?: boolean;
  /** Extra space at the bottom, e.g. `useTabBarInset()` on tab screens. */
  bottomInset?: number;
  /** Set false for full-bleed screens (the map) that place their own content. */
  padded?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
};

/**
 * A screen's frame: background, status bar colour, safe areas, side gutter
 * and a centred max width. Screens put their content inside.
 */
export function Screen({ children, tone = 'light', scroll = false, bottomInset = 0, padded = true, contentStyle }: Props) {
  const insets = useSafeAreaInsets();
  const content: StyleProp<ViewStyle> = [
    // Scrolling: the content may grow past the screen. Not scrolling: it is the
    // screen's height exactly, so a list inside scrolls itself (react-native-web
    // would otherwise grow the page to the list's full height).
    scroll ? { flexGrow: 1 } : { flex: 1, minHeight: 0 },
    {
      width: '100%',
      maxWidth: padded ? MAX_CONTENT_WIDTH : undefined,
      alignSelf: 'center',
      paddingTop: padded ? insets.top + space.xl : 0,
      paddingBottom: padded ? insets.bottom + bottomInset + space.xl : 0,
      paddingHorizontal: padded ? space.gutter : 0,
      gap: space.lg,
    },
    contentStyle,
  ];

  return (
    <View style={{ flex: 1, backgroundColor: BACKGROUND[tone] }}>
      <StatusBar style={tone === 'night' ? 'light' : 'dark'} />
      {scroll ? (
        <>
          <ScrollView contentContainerStyle={content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
          {/* Scrolled content slides under the status bar; cover it so the clock and icons stay readable. */}
          {padded ? (
            <View
              aria-hidden
              pointerEvents="none"
              style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top, backgroundColor: BACKGROUND[tone] }}
            />
          ) : null}
        </>
      ) : (
        <View style={content}>{children}</View>
      )}
    </View>
  );
}
