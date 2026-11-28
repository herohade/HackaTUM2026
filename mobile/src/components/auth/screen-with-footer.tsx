/**
 * A scrolling sign-in or onboarding screen whose primary actions stay pinned
 * at the bottom, above the Android navigation bar (gesture or 3-button) and
 * the iPhone home indicator.
 *
 * Why not `<Screen scroll>` with the button at `marginTop: 'auto'`: when the
 * content is taller than the phone (Pick your home spot, Kindl's intro on a
 * Samsung A17) the button ends up below the fold and can't be tapped until
 * you scroll. Here the content scrolls and the footer never moves.
 */
import type { ReactNode } from 'react';
import { ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MAX_CONTENT_WIDTH, Screen, type ScreenTone } from '@/components/screen';
import { space } from '@/theme/tokens';

type Props = {
  children: ReactNode;
  /** The primary actions, stacked `space.sm` apart. */
  footer: ReactNode;
  tone?: ScreenTone;
  /** Side padding of both the content and the footer. */
  gutter?: number;
  /** Merged into the scrolling content's style, e.g. a different gap. */
  contentStyle?: StyleProp<ViewStyle>;
};

function column(gutter: number): ViewStyle {
  return { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', paddingHorizontal: gutter };
}

export function ScreenWithFooter({ children, footer, tone = 'light', gutter = space.gutter, contentStyle }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <Screen tone={tone} padded={false} contentStyle={{ gap: 0 }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          column(gutter),
          { flexGrow: 1, paddingTop: insets.top + space.xl, paddingBottom: space.lg, gap: space.lg },
          contentStyle,
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
      <View style={[column(gutter), { paddingTop: space.md, paddingBottom: insets.bottom + space.lg, gap: space.sm }]}>{footer}</View>
    </Screen>
  );
}
