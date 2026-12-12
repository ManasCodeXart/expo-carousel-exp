import {
  Canvas,
  ImageShader,
  Rect,
  Shader,
  Skia,
  useImage,
  type DataSourceParam,
  type ShaderProps,
} from '@shopify/react-native-skia';
import type { ImageSource } from 'expo-image';
import { useMemo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';

import {
  buildPageCurlUniforms,
  PAGE_CURL_SKSR,
  type PageCurlUniforms,
} from './pageCurlShader';
import type { HorizontalCardItem } from './carouselTypes';

export type PageTurnCardProps = {
  source: HorizontalCardItem['image'];
  width: number;
  height: number;
  progress: SharedValue<number>;
  anchorY: SharedValue<number>;
  fallback?: ReactNode;
};

function toSkiaSource(source: HorizontalCardItem['image']): DataSourceParam {
  if (typeof source === 'number' || typeof source === 'string') {
    return source;
  }
  const uri = (source as ImageSource).uri;
  return typeof uri === 'string' ? uri : null;
}

export const PageTurnCard = ({
  source,
  width,
  height,
  progress,
  anchorY,
  fallback,
}: PageTurnCardProps) => {
  const image = useImage(toSkiaSource(source));

  const effect = useMemo(() => Skia.RuntimeEffect.Make(PAGE_CURL_SKSR), []);

  const uniforms: SharedValue<PageCurlUniforms> = useDerivedValue(() =>
    buildPageCurlUniforms(progress.value, width, height, anchorY.value),
  );

  return (
    <View style={styles.root}>
      {(!image || !effect) && fallback}
      {effect && (
        <Canvas style={styles.canvas} opaque={false}>
          {image && (
            <Rect x={0} y={0} width={width} height={height}>
              <Shader
                source={effect}
                uniforms={uniforms as unknown as ShaderProps['uniforms']}
              >
                <ImageShader
                  image={image}
                  fit="cover"
                  x={0}
                  y={0}
                  width={width}
                  height={height}
                  tx="clamp"
                  ty="clamp"
                />
              </Shader>
            </Rect>
          )}
        </Canvas>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  canvas: {
    ...StyleSheet.absoluteFill,
  },
});
