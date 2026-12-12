import { StyleSheet, View } from 'react-native';

import { VortexCarousel } from '@/components/VortexCarousel';
import { cards } from '@/data/mockdata';

export default function Index() {
  return (
    <View style={styles.container}>
      <VortexCarousel data={cards} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0b0b0f',
  },
});
