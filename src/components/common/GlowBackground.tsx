import React from 'react';
import {StyleSheet, View} from 'react-native';
import {PALETTE} from '../../constants';

const RING_COUNT = 24;
const BASE_SIZE = 220;
const SIZE_STEP = 34;
const RING_OPACITY = 0.013;

/**
 * Pendar biru lembut di bagian atas layar. Dibuat dari beberapa lingkaran
 * transparan yang menumpuk (tanpa library gradasi), jadi tidak menambah
 * dependensi native. Letakkan sebagai anak pertama layar agar ada di belakang.
 */
const GlowBackground: React.FC = () => (
  <View
    pointerEvents="none"
    style={[StyleSheet.absoluteFill, styles.container]}>
    {Array.from({length: RING_COUNT}, (_, index) => {
      const size = BASE_SIZE + index * SIZE_STEP;
      return (
        <View
          key={size}
          style={[
            styles.ring,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              top: -size / 2 + 60,
            },
          ]}
        />
      );
    })}
  </View>
);

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    overflow: 'hidden',
  },
  ring: {
    position: 'absolute',
    backgroundColor: PALETTE.primary,
    opacity: RING_OPACITY,
  },
});

export default GlowBackground;
