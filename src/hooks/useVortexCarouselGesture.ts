import { usePanGesture } from 'react-native-gesture-handler';
import {
  cancelAnimation,
  useAnimatedReaction,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';

import {
  MAX_PROJECTED_STEPS,
  MAX_SETTLE_STEPS_PER_SECOND,
  SETTLE_DAMPING,
  SETTLE_MASS,
  SETTLE_PROJECTION_SECONDS,
  SETTLE_STIFFNESS,
} from '@/components/vortexCarouselConstants';
import { roundStepIndex } from '@/components/vortexCarouselGeometry';
import { setSharedValue } from '@/components/sharedValue';
import type { VortexSettleSpringConfig } from '@/components/vortexCarouselTypes';

export type UseVortexCarouselGestureOptions = {
  rotation: SharedValue<number>;
  angleStep: number;
  slotCount: number;
  pixelsPerRadian: number;
  initialAnchorIndex?: number;
  settleSpring?: VortexSettleSpringConfig;
};

export const useVortexCarouselGesture = ({
  rotation,
  angleStep,
  slotCount,
  pixelsPerRadian,
  initialAnchorIndex = 0,
  settleSpring,
}: UseVortexCarouselGestureOptions) => {
  const dragStartRotation = useSharedValue(0);

  const anchorIndex = useSharedValue(initialAnchorIndex);
  useAnimatedReaction(
    () => rotation.value,
    (current) => {
      'worklet';
      if (angleStep <= 0) {
        return;
      }
      const nearest = roundStepIndex(current / angleStep);
      if (Math.abs(current - nearest * angleStep) < 0.002) {
        setSharedValue(anchorIndex, nearest);
        return;
      }
      const diff = current - anchorIndex.value * angleStep;
      if (diff >= angleStep) {
        setSharedValue(
          anchorIndex,
          anchorIndex.value + Math.floor(diff / angleStep),
        );
      } else if (diff <= -angleStep) {
        setSharedValue(
          anchorIndex,
          anchorIndex.value + Math.ceil(diff / angleStep),
        );
      }
    },
  );

  const panGesture = usePanGesture({
    activeOffsetX: [-10, 10],
    failOffsetY: [-10, 10],
    onActivate: (event) => {
      'worklet';

      if (slotCount <= 1) {
        return;
      }

      cancelAnimation(rotation);
      setSharedValue(
        dragStartRotation,
        rotation.value + event.translationX / pixelsPerRadian,
      );
    },
    onUpdate: (event) => {
      'worklet';
      if (slotCount <= 1) {
        return;
      }

      setSharedValue(
        rotation,
        dragStartRotation.value - event.translationX / pixelsPerRadian,
      );
    },
    onDeactivate: (event) => {
      'worklet';
      if (slotCount <= 1) {
        return;
      }

      const releaseVelocity = event.canceled
        ? 0
        : -event.velocityX / pixelsPerRadian;

      const projectedSteps = Math.min(
        Math.max(
          (releaseVelocity / angleStep) * SETTLE_PROJECTION_SECONDS,
          -MAX_PROJECTED_STEPS,
        ),
        MAX_PROJECTED_STEPS,
      );
      const targetStep = roundStepIndex(
        rotation.value / angleStep + projectedSteps,
      );
      const targetRotation = targetStep * angleStep;

      const maxStartVelocity = MAX_SETTLE_STEPS_PER_SECOND * angleStep;
      const startVelocity = Math.min(
        Math.max(releaseVelocity, -maxStartVelocity),
        maxStartVelocity,
      );

      setSharedValue(
        rotation,
        withSpring(targetRotation, {
          stiffness: settleSpring?.stiffness ?? SETTLE_STIFFNESS,
          damping: settleSpring?.damping ?? SETTLE_DAMPING,
          mass: settleSpring?.mass ?? SETTLE_MASS,
          velocity: startVelocity,
        }),
      );
    },
  });
  return { panGesture, anchorIndex };
};
