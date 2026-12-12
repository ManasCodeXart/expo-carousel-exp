import { Extrapolation, interpolate } from 'react-native-reanimated';

import {
  CARD_ASPECT_RATIO,
  CARD_HEIGHT_FIT_RATIO,
  CARD_MAX_WIDTH,
  CARD_WIDTH_RATIO,
  CURL_MAX_PROGRESS,
  MIN_OPACITY,
  MIN_SCALE,
  MIN_RING_SLOTS,
  VERTICAL_ARC_RATIO,
} from './vortexCarouselConstants';

export const getVortexCardWidth = (
  windowWidth: number,
  windowHeight: number,
  aspectRatio: number = CARD_ASPECT_RATIO,
) =>
  Math.min(
    windowWidth * CARD_WIDTH_RATIO,
    windowHeight * CARD_HEIGHT_FIT_RATIO * aspectRatio,
    CARD_MAX_WIDTH,
  );

export const getVortexSlotCount = (
  itemCount: number,
  minRingSlots: number = MIN_RING_SLOTS,
) => (itemCount > 0 ? Math.max(itemCount, minRingSlots) : 0);

export const getVortexAngleStep = (
  itemCount: number,
  minRingSlots: number = MIN_RING_SLOTS,
) => {
  const slotCount = getVortexSlotCount(itemCount, minRingSlots);
  return slotCount > 0 ? (2 * Math.PI) / slotCount : 0;
};

export function roundStepIndex(value: number) {
  'worklet';
  return Math.sign(value) * Math.round(Math.abs(value));
}

export function getVortexCardMotion(input: {
  index: number;
  angleStep: number;
  rotation: number;
  anchorIndex: number;
  radius: number;
  height: number;
  verticalArcRatio?: number;
  minScale?: number;
  minOpacity?: number;
  curlMaxProgress?: number;
}) {
  'worklet';
  const {
    index,
    angleStep,
    rotation,
    anchorIndex,
    radius,
    height,
    verticalArcRatio = VERTICAL_ARC_RATIO,
    minScale = MIN_SCALE,
    minOpacity = MIN_OPACITY,
    curlMaxProgress = CURL_MAX_PROGRESS,
  } = input;
  const rawAngle = index * angleStep - rotation;

  const angle = rawAngle - 2 * Math.PI * Math.round(rawAngle / (2 * Math.PI));

  const depth = Math.cos(angle);

  let curlProgress = 0;
  if (angleStep > 0) {
    const positionIndex = Math.round((rotation + angle) / angleStep);
    if (positionIndex === anchorIndex) {
      const ax = Math.abs(angle) / angleStep;
      let magnitude = 0;
      if (ax < 0.7) {
        const t = ax / 0.7;
        magnitude = t * t * (3 - 2 * t);
      } else if (ax < 1) {
        const t = (ax - 0.7) / 0.3;
        magnitude = 1 - t * t * (3 - 2 * t);
      }
      curlProgress = Math.sign(angle) * magnitude * curlMaxProgress;
    }
  }

  return {
    angle,
    depth,
    x: Math.sin(angle) * radius,
    y: interpolate(
      depth,
      [-1, 1],
      [-height * verticalArcRatio, 0],
      Extrapolation.CLAMP,
    ),
    scale: interpolate(depth, [-1, 1], [minScale, 1], Extrapolation.CLAMP),
    opacity: interpolate(depth, [-1, 1], [minOpacity, 1], Extrapolation.CLAMP),
    rotateYDeg: angle * (180 / Math.PI),
    curlProgress,
  };
}
