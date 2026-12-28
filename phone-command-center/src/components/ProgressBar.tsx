import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, gradients, radius } from '../theme/tokens';

// value: 0..1 oder null (unbekannt -> leere Leiste)
export function ProgressBar({ value, tone }: { value: number | null; tone?: 'normal' | 'warning' | 'danger' }) {
  const fill =
    tone === 'danger' ? ([colors.danger, colors.danger] as const)
    : tone === 'warning' ? ([colors.warning, colors.warning] as const)
    : gradients.primary;
  return (
    <View style={styles.track} accessibilityRole="progressbar"
      accessibilityValue={value == null ? undefined : { min: 0, max: 100, now: Math.round(value * 100) }}>
      {value != null && (
        <LinearGradient colors={fill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          style={[styles.fill, { width: `${Math.max(2, value * 100)}%` }]} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 10, borderRadius: radius.pill, backgroundColor: colors.surfaceRaised, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
});
