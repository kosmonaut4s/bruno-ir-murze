import { StyleSheet, Text } from 'react-native';
import { colors, spacing, type } from '../theme/tokens';

export function SectionTitle({ children }: { children: string }) {
  return <Text style={styles.t}>{children.toUpperCase()}</Text>;
}

const styles = StyleSheet.create({
  t: { ...type.label, color: colors.textMuted, marginTop: spacing.xl, marginBottom: spacing.md },
});
