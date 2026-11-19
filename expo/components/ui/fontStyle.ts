import { StyleProp, StyleSheet, TextStyle } from 'react-native';
import { fontFamilies } from '@/constants/design-tokens';

function familyForWeight(weight: TextStyle['fontWeight'] | undefined): string {
  switch (String(weight ?? '400')) {
    case '500':
    case 'medium':
      return fontFamilies.medium;
    case '600':
    case 'semibold':
      return fontFamilies.semibold;
    case '700':
    case 'bold':
      return fontFamilies.bold;
    case '800':
    case '900':
    case 'extrabold':
    case 'black':
      return fontFamilies.extrabold;
    default:
      return fontFamilies.regular;
  }
}

export function resolveTextStyle(style: StyleProp<TextStyle>): TextStyle {
  const flat: TextStyle = StyleSheet.flatten(style) ?? {};
  const { fontWeight, fontFamily, ...rest } = flat;
  return { ...rest, fontFamily: fontFamily ?? familyForWeight(fontWeight) };
}
