// Fitbod Typography Settings
// Primary: San Francisco (system default on iOS)

import { Platform, TextStyle } from 'react-native';

const fontFamily = Platform.select({
  ios: 'SF Pro Display',
  android: 'Roboto',
  default: 'System',
});

export const typography = {
  hero: {
    fontSize: 48,
    fontWeight: '800',
    lineHeight: 52,
    letterSpacing: -0.5,
    fontFamily,
  } as TextStyle,
  h1: {
    fontSize: 28,
    fontWeight: '700',
    lineHeight: 34,
    fontFamily,
  } as TextStyle,
  h2: {
    fontSize: 22,
    fontWeight: '600',
    lineHeight: 28,
    fontFamily,
  } as TextStyle,
  h3: {
    fontSize: 18,
    fontWeight: '600',
    lineHeight: 24,
    fontFamily,
  } as TextStyle,
  body: {
    fontSize: 16,
    fontWeight: '400',
    lineHeight: 22,
    fontFamily,
  } as TextStyle,
  bodyBold: {
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 22,
    fontFamily,
  } as TextStyle,
  caption: {
    fontSize: 13,
    fontWeight: '400',
    lineHeight: 18,
    fontFamily,
  } as TextStyle,
  label: {
    fontSize: 11,
    fontWeight: '600',
    lineHeight: 14,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    fontFamily,
  } as TextStyle,
} as const;