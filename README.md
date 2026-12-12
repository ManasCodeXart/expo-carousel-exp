# expo-carousel-exp

A ring-shaped image carousel built with Expo and React Native. Swipe sideways and the cards travel around the ring; the front card bends like a turning page through a Skia shader, over a blurred copy of the same images.

<!-- Hero GIF placeholder: replace hero.gif with a recording of the carousel. -->
![hero.gif](hero.gif)

## ⚙️ Installation

The carousel isn't an npm package — it's source you bring into your own app. Take `src/components/`, `src/hooks/useVortexCarouselGesture.ts`, and `src/constants/scaling.ts`, and keep the `@/*` → `src/*` path alias those files rely on (or adjust the imports). Then:

```bash
npx expo install react-native-reanimated react-native-worklets react-native-gesture-handler react-native-safe-area-context expo-blur expo-image @shopify/react-native-skia
```

`react-native-worklets` is a separate, required install alongside Reanimated 4. The carousel also expects a `GestureHandlerRootView` around the app and a `SafeAreaProvider` above it (Expo Router supplies the latter for routes; see the demo's `src/app/_layout.tsx` for the former).

## 🚀 Usage

```tsx
import { VortexCarousel } from "@/components/VortexCarousel";
import { cards } from "@/data/mockdata";

export default function Index() {
  return <VortexCarousel data={cards} />;
}
```

Each item needs an `id` and an `image`. Swiping rotates the ring and letting go settles it onto the nearest card with a spring. If you need to know which card ended up in front, `onIndexChange` receives its index in `data`; if you'd rather drive the ring yourself, hand the component a `rotation` shared value and it will drag and settle through yours.

Two behaviours worth knowing before you wire it up: with fewer than 10 items the list loops around the back of the ring to fill 10 slots, and cards aren't tappable — sideways dragging is the only interaction.

## 🔧 Tuning it

- Images — the `data` prop; demo posters live in `src/data/mockdata.ts`
- Card dimensions, ring size, background blur, and the settle spring — props on `VortexCarousel`, typed in `src/components/vortexCarouselTypes.ts` with defaults in `src/components/vortexCarouselConstants.ts`
- How cards are positioned around the ring — `src/components/vortexCarouselGeometry.ts`
- How a swipe becomes rotation — `src/hooks/useVortexCarouselGesture.ts`
- The page-bend effect — `src/components/pageCurlShader.ts`

## 🧱 Stack

Expo SDK 58 · React Native 0.88 · Reanimated 4 · Gesture Handler 3.3 · Skia 2.14 · expo-blur · expo-image · TypeScript 6
