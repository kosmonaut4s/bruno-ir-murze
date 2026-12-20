// Zentrale Design-Tokens. Alle Farben/Abstände kommen von hier,
// damit spätere Module einheitlich aussehen.
export const colors = {
  bg: '#0A0B14',
  surface: '#12142A',
  surfaceRaised: '#1A1D3A',
  border: '#262A52',
  text: '#F2F3FF',
  textMuted: '#9AA0C8',
  textFaint: '#5F6590',
  primary: '#4F7CFF',
  accent: '#9B5CFF',
  success: '#2ED3A0',
  warning: '#FFB547',
  danger: '#FF5C7A',
} as const;

export const gradients = {
  hero: ['#1B2456', '#2A1650'] as const,
  primary: ['#4F7CFF', '#9B5CFF'] as const,
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 14, lg: 20, pill: 999 } as const;

export const type = {
  hero: { fontSize: 28, fontWeight: '800' as const, letterSpacing: 0.5 },
  title: { fontSize: 20, fontWeight: '700' as const },
  label: { fontSize: 13, fontWeight: '600' as const, letterSpacing: 0.8 },
  body: { fontSize: 15, fontWeight: '400' as const },
  small: { fontSize: 12, fontWeight: '500' as const },
  metric: { fontSize: 26, fontWeight: '800' as const },
};
