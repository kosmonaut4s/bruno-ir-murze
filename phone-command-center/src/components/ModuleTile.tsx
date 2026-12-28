import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { colors, radius, spacing, type } from '../theme/tokens';
import { ModuleInfo } from '../data/modules';

export function ModuleTile({ module, currentPhase }: { module: ModuleInfo; currentPhase: number }) {
  const ready = module.phase <= currentPhase;
  return (
      <Pressable onPress={() => router.push({ pathname: '/module/[id]', params: { id: module.id } })}
        accessibilityRole="button"
        style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
        accessibilityLabel={`${module.title}, ${ready ? 'aktiv' : `ab Etappe ${module.phase}`}`}>
        <View style={styles.row}>
          <Text style={styles.icon}>{module.icon}</Text>
          <Text style={styles.number}>{module.number}</Text>
        </View>
        <Text style={styles.title} numberOfLines={2}>{module.title}</Text>
        <View style={[styles.badge, ready ? styles.badgeReady : null]}>
          <Text style={[styles.badgeText, ready ? styles.badgeTextReady : null]}>
            {ready ? 'Aktiv' : `Etappe ${module.phase}`}
          </Text>
        </View>
      </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flexBasis: '48%', flexGrow: 1, minHeight: 128,
    backgroundColor: colors.surface, borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.md, padding: spacing.md, justifyContent: 'space-between',
  },
  pressed: { backgroundColor: colors.surfaceRaised, transform: [{ scale: 0.98 }] },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  icon: { fontSize: 22, color: colors.primary },
  number: { ...type.small, color: colors.textFaint },
  title: { ...type.body, fontWeight: '700', color: colors.text, marginVertical: spacing.sm },
  badge: { alignSelf: 'flex-start', paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.surfaceRaised },
  badgeReady: { backgroundColor: 'rgba(46,211,160,0.15)' },
  badgeText: { ...type.small, color: colors.textMuted },
  badgeTextReady: { color: colors.success },
});
