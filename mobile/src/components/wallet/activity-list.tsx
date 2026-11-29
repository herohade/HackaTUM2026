import { Text, View } from 'react-native';

import { dayLabel, type ActivityRow } from '@/features/coins/activity';
import { useNow } from '@/features/community/store';
import { useT } from '@/features/i18n';
import { chunky, colors, radius, space, type } from '@/theme/tokens';

/** "Lately": your newest coins, points and purchases. */
export function ActivityList({ rows }: { rows: ActivityRow[] }) {
  const t = useT();
  const now = useNow(60000);
  return (
    <View style={{ gap: space.sm }}>
      <Text accessibilityRole="header" style={[type.section, { fontSize: 18, color: colors.text }]}>
        {t('wallet.lately')}
      </Text>
      {rows.length === 0 ? (
        <Text style={[type.caption, { color: colors.muted }]}>
          {t('wallet.latelyEmpty')}
        </Text>
      ) : (
        rows.map((row) => <Row key={row.key} row={row} where={`${dayLabel(row.at, now)} · ${row.where}`} />)
      )}
    </View>
  );
}

function Row({ row, where }: { row: ActivityRow; where: string }) {
  return (
    <View
      accessible
      accessibilityLabel={`${row.title}, ${where}, ${row.amount}`}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: space.snug,
        borderRadius: radius.md,
        borderCurve: 'continuous',
        backgroundColor: colors.card,
        paddingVertical: space.snug,
        paddingHorizontal: space.cozy,
        boxShadow: chunky(3, colors.line),
      }}
    >
      <View style={{ flexShrink: 1 }}>
        <Text style={[type.chip, { color: colors.text }]} numberOfLines={1}>
          {row.title}
        </Text>
        <Text style={[type.tab, { fontFamily: type.caption.fontFamily, color: colors.muted }]} numberOfLines={1}>
          {where}
        </Text>
      </View>
      <Text style={[type.caption, { fontFamily: type.chip.fontFamily, color: row.spent ? colors.body : colors.primaryText, textAlign: 'right', flexShrink: 0, maxWidth: '50%' }]}>
        {row.amount}
      </Text>
    </View>
  );
}
