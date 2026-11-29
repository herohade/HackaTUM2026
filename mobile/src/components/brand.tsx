/**
 * The Meetball brand: the headband ball (logo mark) and the "Meetball" wordmark.
 * The wordmark uses Nunito Black Italic: as rounded as the logo, leaning forward
 * like a ball in play. "ball" takes the logo's orange.
 */
import { Image } from 'expo-image';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { useT } from '@/features/i18n';
import { colors, fonts } from '@/theme/tokens';

const MARK = require('../../assets/images/logo-mark.png');
/** logo-mark.png is 640 x 443. */
const MARK_RATIO = 443 / 640;

export const APP_NAME = 'Meetball';

type Tone = 'onDark' | 'onLight';

/** The headband ball. `width` in points; the height follows the artwork. */
export function BrandMark({ width, style }: { width: number; style?: StyleProp<ViewStyle> }) {
  const t = useT();
  return (
    <View style={style} accessible accessibilityRole="image" accessibilityLabel={t('brand.logo')}>
      <Image source={MARK} style={{ width, height: width * MARK_RATIO }} contentFit="contain" />
    </View>
  );
}

/** "Meetball" with "ball" in orange. */
export function Wordmark({ size, tone }: { size: number; tone: Tone }) {
  const meet = tone === 'onDark' ? colors.inverse : colors.text;
  const ball = tone === 'onDark' ? colors.orange : colors.brandBallOnLight;
  return (
    <Text
      accessibilityRole="header"
      accessibilityLabel={APP_NAME}
      style={{
        fontFamily: fonts.brand,
        fontSize: size,
        lineHeight: Math.round(size * 1.15),
        letterSpacing: -size * 0.02,
        // Italic glyphs lean past their box; without this Android clips the last "l".
        paddingRight: size * 0.12,
        includeFontPadding: false,
      }}
    >
      <Text style={{ color: meet }}>Meet</Text>
      <Text style={{ color: ball }}>ball</Text>
    </Text>
  );
}

/** Mark and wordmark side by side, for headers. */
export function BrandLockup({ size, tone }: { size: number; tone: Tone }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.3 }}>
      <BrandMark width={size * 1.9} />
      <Wordmark size={size} tone={tone} />
    </View>
  );
}
