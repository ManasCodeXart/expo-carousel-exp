import type { StyleProp, ViewStyle } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';

import type { HorizontalCardItem } from './carouselTypes';

export type VortexCardItem = HorizontalCardItem;

export type VortexSettleSpringConfig = {
  stiffness?: number;
  damping?: number;
  mass?: number;
};

export type VortexCarouselProps = {
  data: HorizontalCardItem[];
  rotation?: SharedValue<number>;
  initialIndex?: number;
  onIndexChange?: (index: number) => void;
  style?: StyleProp<ViewStyle>;
  cardWidth?: number;
  cardAspectRatio?: number;
  cardBorderRadius?: number;
  radiusRatio?: number;
  perspective?: number;
  verticalArcRatio?: number;
  minOpacity?: number;
  minScale?: number;
  minRingSlots?: number;
  curlMaxProgress?: number;
  showBackground?: boolean;
  backgroundBlurIntensity?: number;
  backgroundScale?: number;
  dragIntervalsPerStep?: number;
  settleSpring?: VortexSettleSpringConfig;
};
