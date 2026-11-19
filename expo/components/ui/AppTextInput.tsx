import React, { forwardRef } from 'react';
import { TextInput, TextInputProps } from 'react-native';
import { resolveTextStyle } from './fontStyle';

export const AppTextInput = forwardRef<React.ElementRef<typeof TextInput>, TextInputProps>(
  function AppTextInput({ style, ...rest }, ref) {
    return <TextInput ref={ref} {...rest} style={resolveTextStyle(style)} />;
  }
);

export default AppTextInput;
