import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BatteryState } from 'expo-battery';
import { Card } from '../components/Card';
import { ProgressBar } from '../components/ProgressBar';
import { SectionTitle } from '../components/SectionTitle';
import { ModuleTile } from '../components/ModuleTile';
import { MODULES } from '../data/modules';
import { formatBytes, ratio } from '../data/format';
import { useDeviceStatus } from '../hooks/useDeviceStatus';
import { colors, gradients, radius, spacing, type } from '../theme/tokens';

import { CURRENT_PHASE } from '../data/phase';

const batteryStateLabel: Record<BatteryState, string> = {
  [BatteryState.UNKNOWN]: 'Status unbekannt',
  [BatteryState.UNPLUGGED]: 'Entlädt',
  [BatteryState.CHARGING]: 'Lädt',
  [BatteryState.FULL]: 'Voll',
  [BatteryState.NOT_CHARGING]: 'Lädt nicht',
};

export default function Dashboard() {
  const insets = useSafeAreaInsets();
  const { status, refresh, refreshing } = useDeviceStatus();

  const used = status.storageTotal != null && status.storageFree != null ? status.storageTotal - status.storageFree : null;
  const usedRatio = ratio(used, status.storageTotal);
  const storageTone = usedRatio == null ? 'normal' : usedRatio > 0.9 ? 'danger' : usedRatio > 0.8 ? 'warning' : 'normal';
  const battery = status.batteryLevel;
  const batteryTone = battery == null ? 'normal' : battery < 0.15 ? 'danger' : battery < 0.3 ? 'warning' : 'normal';

  const alerts: string[] = [];
  if (usedRatio != null && usedRatio > 0.8) alerts.push(`Speicher zu ${Math.round(usedRatio * 100)} % belegt.`);
  if (battery != null && battery < 0.2 && status.batteryState !== BatteryState.CHARGING) alerts.push('Akku unter 20 %.');
  if (status.lowPowerMode) alerts.push('Energiesparmodus ist aktiv.');

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.xxl, paddingHorizontal: spacing.lg }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} colors={[colors.primary]} />}>
      <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <Text style={styles.kicker}>PHONE COMMAND CENTER</Text>
        <Text style={styles.heroTitle}>{status.model}</Text>
        <Text style={styles.heroSub}>
          Android {status.osVersion} · RAM {formatBytes(status.totalMemory)}
        </Text>
        <View style={[styles.statusPill, alerts.length ? styles.pillWarn : styles.pillOk]}>
          <Text style={[styles.pillText, { color: alerts.length ? colors.warning : colors.success }]}>
            {alerts.length ? `${alerts.length} Hinweis${alerts.length > 1 ? 'e' : ''}` : 'System in Ordnung'}
          </Text>
        </View>
      </LinearGradient>

      <SectionTitle>Systemzustand</SectionTitle>
      <View style={styles.grid}>
        <Card style={styles.metricCard}>
          <Text style={styles.metricLabel}>Speicher</Text>
          <Text style={styles.metric}>{usedRatio == null ? '–' : `${Math.round(usedRatio * 100)} %`}</Text>
          <ProgressBar value={usedRatio} tone={storageTone} />
          <Text style={styles.metricSub}>
            {status.storageTotal == null ? 'Nicht lesbar' : `${formatBytes(status.storageFree)} frei von ${formatBytes(status.storageTotal)}`}
          </Text>
        </Card>
        <Card style={styles.metricCard}>
          <Text style={styles.metricLabel}>Akku</Text>
          <Text style={styles.metric}>{battery == null ? '–' : `${Math.round(battery * 100)} %`}</Text>
          <ProgressBar value={battery} tone={batteryTone} />
          <Text style={styles.metricSub}>{batteryStateLabel[status.batteryState]}</Text>
        </Card>
      </View>

      {alerts.length > 0 && (
        <Card style={styles.alertCard}>
          {alerts.map((a) => (
            <Text key={a} style={styles.alertText}>• {a}</Text>
          ))}
        </Card>
      )}

      <SectionTitle>Module</SectionTitle>
      <View style={styles.grid}>
        {MODULES.map((m) => (
          <ModuleTile key={m.id} module={m} currentPhase={CURRENT_PHASE} />
        ))}
      </View>

      <SectionTitle>Sicherheitsregeln</SectionTitle>
      <Card>
        {[
          'Nichts wird ohne deine Bestätigung gelöscht.',
          'Vor jeder größeren Aktion siehst du, was sich ändert.',
          'API-Schlüssel liegen nie in der App.',
          'KI-Vorschläge werden nie automatisch ausgeführt.',
        ].map((r) => (
          <Text key={r} style={styles.rule}>✓ {r}</Text>
        ))}
      </Card>

      <Text style={styles.footer}>
        Etappe {CURRENT_PHASE} · Zum Aktualisieren nach unten ziehen
        {status.updatedAt ? ` · ${status.updatedAt.toLocaleTimeString()}` : ''}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  hero: { borderRadius: radius.lg, padding: spacing.xl },
  kicker: { ...type.label, color: colors.accent },
  heroTitle: { ...type.hero, color: colors.text, marginTop: spacing.sm },
  heroSub: { ...type.body, color: colors.textMuted, marginTop: spacing.xs },
  statusPill: { alignSelf: 'flex-start', marginTop: spacing.lg, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill },
  pillOk: { backgroundColor: 'rgba(46,211,160,0.15)' },
  pillWarn: { backgroundColor: 'rgba(255,181,71,0.15)' },
  pillText: { ...type.small, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  metricCard: { flexBasis: '48%', flexGrow: 1, gap: spacing.sm },
  metricLabel: { ...type.label, color: colors.textMuted },
  metric: { ...type.metric, color: colors.text },
  metricSub: { ...type.small, color: colors.textMuted },
  alertCard: { marginTop: spacing.md, borderColor: colors.warning },
  alertText: { ...type.body, color: colors.warning, marginVertical: 2 },
  rule: { ...type.body, color: colors.text, marginVertical: spacing.xs },
  footer: { ...type.small, color: colors.textFaint, textAlign: 'center', marginTop: spacing.xl },
});
