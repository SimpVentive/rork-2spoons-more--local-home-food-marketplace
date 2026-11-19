import React, { forwardRef } from 'react';
import { Text, TextProps } from 'react-native';
import { resolveTextStyle } from './fontStyle';

export const AppText = forwardRef<React.ElementRef<typeof Text>, TextProps>(function AppText(
  { style, ...rest },
  ref
) {
  return <Text ref={ref} {...rest} style={resolveTextStyle(style)} />;
});

export default AppText;
