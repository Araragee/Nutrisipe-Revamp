import { View, Text } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { palette, type } from '../theme/tokens';

// Bowl + sprout mark. viewBox 0 0 36 36, all paths white on an Ember gradient squircle.
export const MARK_PATHS = {
  bowl: 'M7 18.5h22a11 11 0 0 1-22 0Z',
  leafRight: 'M18.4 16.6c-.7-5 1.9-9 7.9-10.1.5 5.6-2.5 9.3-7.9 10.1Z',
  leafLeft: 'M16.9 16.7c-.2-3.2-2.2-5.4-5.5-6-.1 3.3 2 5.5 5.5 6Z', // opacity 0.85
};

export function Mark({ size = 34 }: { size?: number }) {
  return (
    <LinearGradient
      colors={[palette.emberLight, palette.ember]}
      start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
      style={{ width: size, height: size, borderRadius: size * 0.32, alignItems: 'center', justifyContent: 'center' }}
    >
      <Svg width={size * 0.7} height={size * 0.7} viewBox="0 0 36 36">
        <Path d={MARK_PATHS.bowl} fill="#fff" />
        <Path d={MARK_PATHS.leafRight} fill="#fff" />
        <Path d={MARK_PATHS.leafLeft} fill="#fff" opacity={0.85} />
      </Svg>
    </LinearGradient>
  );
}

// Wordmark: lowercase "sizzl", Montserrat 900, Ember on the final "l" only.
export function Wordmark({ size = 21, color, accent = palette.ember }: { size?: number; color: string; accent?: string }) {
  return (
    <Text style={[type.wordmark, { fontSize: size, color }]}>
      sizz<Text style={{ color: accent }}>l</Text>
    </Text>
  );
}

export function Lockup({ dark, size = 21 }: { dark?: boolean; size?: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Mark size={size * 1.62} />
      <Wordmark size={size} color={dark ? '#F7F5F2' : '#14181E'} accent={dark ? palette.emberLight : palette.ember} />
    </View>
  );
}
