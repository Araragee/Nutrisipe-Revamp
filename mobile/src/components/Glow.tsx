import { useId } from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

/** Radial glow fill (RN has no radial-gradient). cx/cy in 0–1. */
export function Glow({ color, base, cx = 0.5, cy = 0.3, r = 0.7, style }: { color: string; base?: string; cx?: number; cy?: number; r?: number; style?: StyleProp<ViewStyle> }) {
  const id = 'g' + useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Svg pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, style]} width="100%" height="100%">
      <Defs>
        <RadialGradient id={id} cx={cx} cy={cy} r={r} gradientUnits="objectBoundingBox">
          <Stop offset="0" stopColor={color} stopOpacity={1} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      {base ? <Rect width="100%" height="100%" fill={base} /> : null}
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}
