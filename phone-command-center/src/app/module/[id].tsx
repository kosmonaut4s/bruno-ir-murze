import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Card } from '../../components/Card';
import { SectionTitle } from '../../components/SectionTitle';
import { getModule } from '../../data/modules';
import { CURRENT_PHASE } from '../../data/phase';
import { colors, radius, spacing, type } from '../../theme/tokens';

export default function ModuleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const mod = getModule(id ?? '');

  if (!mod) {
    return (
      <View style={styles.screen}>
        <Text style={styles.body}>Modul nicht gefunden.</Text>
      </View>
    );
  }
  const ready = mod.phase <= CURRENT_PHASE;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}>
      <Stack.Screen options={{ title: mod.title }} />
      <Text style={styles.icon}>{mod.icon}</Text>
      <Text style={styles.title}>{mod.number} · {mod.title}</Text>
      <Text style={styles.body}>{mod.summary}</Text>
      <View style={[styles.badge, ready && styles.badgeReady]}>
        <Text style={[styles.badgeText, ready && { color: colors.success }]}>
          {ready ? 'Aktiv' : `Kommt in Etappe ${mod.phase}`}
        </Text>
      </View>

      <SectionTitle>Geplante Funktionen</SectionTitle>
      <Card>
        {mod.features.map((f) => <Text key={f} style={styles.item}>• {f}</Text>)}
      </Card>

      {mod.limits.length > 0 && (
        <>
          <SectionTitle>Android-Grenzen</SectionTitle>
          <Card style={{ borderColor: colors.warning }}>
            {mod.limits.map((l) => <Text key={l} style={[styles.item, { color: colors.warning }]}>! {l}</Text>)}
          </Card>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  icon: { fontSize: 40, color: colors.primary },
  title: { ...type.title, color: colors.text, marginTop: spacing.sm },
  body: { ...type.body, color: colors.textMuted, marginTop: spacing.sm, lineHeight: 22 },
  badge: { alignSelf: 'flex-start', marginTop: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, backgroundColor: colors.surfaceRaised },
  badgeReady: { backgroundColor: 'rgba(46,211,160,0.15)' },
  badgeText: { ...type.small, fontWeight: '700', color: colors.textMuted },
  item: { ...type.body, color: colors.text, marginVertical: spacing.xs, lineHeight: 22 },
});
