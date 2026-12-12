import type { SharedValue } from 'react-native-reanimated';

export function setSharedValue<T>(sharedValue: SharedValue<T>, value: T) {
  'worklet';
  sharedValue.value = value;
}
