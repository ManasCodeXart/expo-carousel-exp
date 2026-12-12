import { BlurTargetView, BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { memo, useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  StyleSheet,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useVortexCarouselGesture } from '@/hooks/useVortexCarouselGesture';

import type { HorizontalCardItem } from './carouselTypes';
import {
  BACKGROUND_BLUR_INTENSITY,
  BACKGROUND_SCALE,
  CARD_ASPECT_RATIO,
  CARD_BOX_SHADOW,
  CARD_GAP,
  CARD_RADIUS,
  CURL_MAX_PROGRESS,
  DRAG_INTERVALS_PER_STEP,
  MIN_OPACITY,
  MIN_RING_SLOTS,
  MIN_SCALE,
  VERTICAL_ARC_RATIO,
  VORTEX_PERSPECTIVE,
  VORTEX_RADIUS_RATIO,
  Z_INDEX_DEPTH_LEVELS,
} from './vortexCarouselConstants';
import {
  getVortexAngleStep,
  getVortexCardMotion,
  getVortexCardWidth,
  getVortexSlotCount,
} from './vortexCarouselGeometry';
import { PageTurnCard } from './PageTurnCard';
import { setSharedValue } from './sharedValue';
import type { VortexCarouselProps } from './vortexCarouselTypes';

export {
  getVortexAngleStep,
  getVortexCardWidth,
  getVortexSlotCount,
} from './vortexCarouselGeometry';
export { MIN_RING_SLOTS } from './vortexCarouselConstants';

export type {
  VortexCardItem,
  VortexCarouselProps,
  VortexSettleSpringConfig,
} from './vortexCarouselTypes';

type BackgroundImageProps = {
  item: HorizontalCardItem;
  index: number;
  rotation: SharedValue<number>;
  angleStep: number;
  stepDepth: number;
  scale: number;
};

const BackgroundImage = ({
  item,
  index,
  rotation,
  angleStep,
  stepDepth,
  scale,
}: BackgroundImageProps) => {
  const animatedStyle = useAnimatedStyle(() => {
    const depth = Math.cos(index * angleStep - rotation.value);

    return {
      opacity: interpolate(depth, [stepDepth, 1], [0, 1], Extrapolation.CLAMP),
      transform: [{ scale }],
    };
  });

  return (
    <Animated.View style={[styles.backgroundSlot, animatedStyle]}>
      <Image
        source={item.image}
        style={styles.backgroundImage}
        contentFit="cover"
        cachePolicy="memory-disk"
        transition={0}
        recyclingKey={item.id}
        priority="high"
      />
    </Animated.View>
  );
};

const MemoizedBackgroundImage = memo(BackgroundImage);

type VortexBackgroundProps = {
  data: HorizontalCardItem[];
  slotCount: number;
  rotation: SharedValue<number>;
  angleStep: number;
  blurIntensity: number;
  backgroundScale: number;
};

const VortexBackground = ({
  data,
  slotCount,
  rotation,
  angleStep,
  blurIntensity,
  backgroundScale,
}: VortexBackgroundProps) => {
  const blurTargetRef = useRef<ComponentRef<typeof View> | null>(null);
  const stepDepth = slotCount > 1 ? Math.cos(angleStep) : -1;

  return (
    <View
      style={styles.background}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <BlurTargetView ref={blurTargetRef} style={styles.fill}>
        {Array.from({ length: slotCount }, (_, slot) => {
          const item = data[slot % data.length];
          return (
            <MemoizedBackgroundImage
              key={`${item.id}-${slot}`}
              item={item}
              index={slot}
              rotation={rotation}
              angleStep={angleStep}
              stepDepth={stepDepth}
              scale={backgroundScale}
            />
          );
        })}
      </BlurTargetView>
      <BlurView
        blurTarget={blurTargetRef}
        blurMethod="dimezisBlurViewSdk31Plus"
        tint="dark"
        intensity={blurIntensity}
        style={styles.fill}
      />
    </View>
  );
};

type VortexCardProps = {
  item: HorizontalCardItem;
  index: number;
  rotation: SharedValue<number>;
  anchorIndex: SharedValue<number>;
  angleStep: number;
  width: number;
  height: number;
  left: number;
  top: number;
  radius: number;
  perspective: number;
  verticalArcRatio: number;
  minScale: number;
  minOpacity: number;
  curlMaxProgress: number;
  cardBorderRadius: number;
};

const VortexCard = ({
  item,
  index,
  rotation,
  anchorIndex,
  angleStep,
  width,
  height,
  left,
  top,
  radius,
  perspective,
  verticalArcRatio,
  minScale,
  minOpacity,
  curlMaxProgress,
  cardBorderRadius,
}: VortexCardProps) => {
  const motion = useDerivedValue(() =>
    getVortexCardMotion({
      index,
      angleStep,
      rotation: rotation.value,
      anchorIndex: anchorIndex.value,
      radius,
      height,
      verticalArcRatio,
      minScale,
      minOpacity,
      curlMaxProgress,
    }),
  );

  const curlProgress = useDerivedValue(() => motion.value.curlProgress);
  const curlAnchorY = useSharedValue(0.5);

  const drawOrder = useSharedValue(
    Math.round(Math.cos(index * angleStep) * Z_INDEX_DEPTH_LEVELS),
  );
  useAnimatedReaction(
    () => Math.round(motion.value.depth * Z_INDEX_DEPTH_LEVELS),
    (level) => {
      'worklet';
      if (level !== drawOrder.value) {
        setSharedValue(drawOrder, level);
      }
    },
  );

  const drawOrderStyle = useAnimatedStyle(() => ({ zIndex: drawOrder.value }));

  const animatedStyle = useAnimatedStyle(() => {
    const { x, y, scale, opacity, rotateYDeg } = motion.value;

    return {
      opacity,
      transform: [
        { perspective },
        { translateX: x },
        { translateY: y },
        { rotateY: `${rotateYDeg}deg` },
        { scale },
      ],
    };
  });

  const artwork = (
    <Image
      source={item.image}
      style={styles.image}
      contentFit="cover"
      cachePolicy="memory-disk"
      transition={0}
      recyclingKey={item.id}
      priority="high"
    />
  );

  return (
    <Animated.View
      style={[
        styles.card,
        { width, height, left, top, borderRadius: cardBorderRadius },
        drawOrderStyle,
        animatedStyle,
      ]}
      accessibilityRole="image"
      accessibilityLabel={item.id}
    >
      <View style={[styles.cardClip, { borderRadius: cardBorderRadius }]}>
        <PageTurnCard
          source={item.image}
          width={width}
          height={height}
          progress={curlProgress}
          anchorY={curlAnchorY}
          fallback={artwork}
        />
      </View>
    </Animated.View>
  );
};

const MemoizedCard = memo(VortexCard);
export const VortexCarousel = ({
  data,
  rotation: externalRotation,
  initialIndex = 0,
  onIndexChange,
  style,
  cardWidth: cardWidthProp,
  cardAspectRatio = CARD_ASPECT_RATIO,
  cardBorderRadius = CARD_RADIUS,
  radiusRatio = VORTEX_RADIUS_RATIO,
  perspective = VORTEX_PERSPECTIVE,
  verticalArcRatio = VERTICAL_ARC_RATIO,
  minOpacity = MIN_OPACITY,
  minScale = MIN_SCALE,
  minRingSlots = MIN_RING_SLOTS,
  curlMaxProgress = CURL_MAX_PROGRESS,
  showBackground = true,
  backgroundBlurIntensity = BACKGROUND_BLUR_INTENSITY,
  backgroundScale = BACKGROUND_SCALE,
  dragIntervalsPerStep = DRAG_INTERVALS_PER_STEP,
  settleSpring,
}: VortexCarouselProps) => {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [containerSize, setContainerSize] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const handleContainerLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setContainerSize((previous) =>
      previous?.width === width && previous?.height === height
        ? previous
        : { width, height },
    );
  };
  const containerWidth = containerSize?.width ?? windowWidth;
  const containerHeight = containerSize?.height ?? windowHeight;

  const cardWidth =
    cardWidthProp ??
    getVortexCardWidth(windowWidth, windowHeight, cardAspectRatio);
  const cardHeight = cardWidth / cardAspectRatio;

  const radius = cardWidth * radiusRatio;

  const availableWidth = Math.max(
    containerWidth - insets.left - insets.right,
    0,
  );
  const availableHeight = Math.max(
    containerHeight - insets.top - insets.bottom,
    0,
  );
  const cardTop = insets.top + (availableHeight - cardHeight) / 2;
  const cardLeft = insets.left + (availableWidth - cardWidth) / 2;

  const itemCount = data.length;

  const slotCount = getVortexSlotCount(itemCount, minRingSlots);
  const angleStep = getVortexAngleStep(itemCount, minRingSlots);

  const pixelsPerRadian =
    angleStep > 0
      ? ((cardWidth + CARD_GAP) * dragIntervalsPerStep) / angleStep
      : 1;

  const internalRotation = useSharedValue(initialIndex * angleStep);
  const rotation = externalRotation ?? internalRotation;

  const { panGesture, anchorIndex } = useVortexCarouselGesture({
    rotation,
    angleStep,
    slotCount,
    pixelsPerRadian,
    initialAnchorIndex: initialIndex,
    settleSpring,
  });

  const onIndexChangeRef = useRef(onIndexChange);
  useEffect(() => {
    onIndexChangeRef.current = onIndexChange;
  }, [onIndexChange]);

  const toDisplayedIndex = (stepIndex: number) => {
    const frontSlot = ((stepIndex % slotCount) + slotCount) % slotCount;
    return frontSlot % itemCount;
  };

  const lastNotifiedIndexRef = useRef<number | null>(
    itemCount > 0 && slotCount > 0
      ? toDisplayedIndex(initialIndex)
      : null,
  );
  const notifyIndexChange = (unwrappedIndex: number) => {
    if (itemCount <= 0 || slotCount <= 0) {
      return;
    }
    const index = toDisplayedIndex(unwrappedIndex);
    if (lastNotifiedIndexRef.current === index) {
      return;
    }
    lastNotifiedIndexRef.current = index;
    onIndexChangeRef.current?.(index);
  };
  useAnimatedReaction(
    () => anchorIndex.value,
    (current) => {
      'worklet';
      runOnJS(notifyIndexChange)(current);
    },
  );

  return (
    <GestureDetector gesture={panGesture}>
      <View style={[styles.container, style]} onLayout={handleContainerLayout}>
        {showBackground && (
          <VortexBackground
            data={data}
            slotCount={slotCount}
            rotation={rotation}
            angleStep={angleStep}
            blurIntensity={backgroundBlurIntensity}
            backgroundScale={backgroundScale}
          />
        )}

        <View style={styles.cardsLayer}>
          {Array.from({ length: slotCount }, (_, slot) => {
            const item = data[slot % data.length];
            return (
              <MemoizedCard
                key={`${item.id}-${slot}`}
                item={item}
                index={slot}
                rotation={rotation}
                anchorIndex={anchorIndex}
                angleStep={angleStep}
                width={cardWidth}
                height={cardHeight}
                left={cardLeft}
                top={cardTop}
                radius={radius}
                perspective={perspective}
                verticalArcRatio={verticalArcRatio}
                minScale={minScale}
                minOpacity={minOpacity}
                curlMaxProgress={curlMaxProgress}
                cardBorderRadius={cardBorderRadius}
              />
            );
          })}
        </View>
      </View>
    </GestureDetector>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
  },
  cardsLayer: {
    ...StyleSheet.absoluteFill,
  },
  card: {
    position: 'absolute',
    borderRadius: CARD_RADIUS,
    boxShadow: CARD_BOX_SHADOW,
  },
  cardClip: {
    flex: 1,
    borderRadius: CARD_RADIUS,
    overflow: 'hidden',
    backgroundColor: '#15151b',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  background: {
    ...StyleSheet.absoluteFill,
  },
  fill: {
    ...StyleSheet.absoluteFill,
  },
  backgroundSlot: {
    ...StyleSheet.absoluteFill,
  },
  backgroundImage: {
    width: '100%',
    height: '100%',
  },
});
