import { useEffect, useId } from 'react';
import { View, Text } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withTiming, withDelay, Easing, useReducedMotion } from 'react-native-reanimated';
import Svg, { Path, Defs, LinearGradient as SvgGrad, Stop, Circle } from 'react-native-svg';
import { Mark } from './Logo';
import { palette } from '../theme/tokens';

/**
 * Sizzl loader (mockup: loader() in Sizzl Mobile.dc.html)
 * - mark bobs ±3px (1.6s ease-in-out loop)
 * - sprout sways ±7° (1.6s) — optional: split the mark SVG to animate the leaves group
 * - 3 oil bubbles rise 18px and fade (1.5s, staggered 0.4s)
 * - Ember arc spins (0.9s linear) on a faint track ring (2.5px)
 * Sizes used: 84 (splash, dark), 64 (3D placeholder, dark), 52 (macro ring placeholder, light)
 */
export function Loader({ size = 64, label, dark }: { size?: number; label?: string; dark?: boolean }) {
  const reduce = useReducedMotion();
  const gid = 'arc' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const spin = useSharedValue(0);
  const bob = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    spin.value = withRepeat(withTiming(360, { duration: 900, easing: Easing.linear }), -1);
    bob.value = withRepeat(withTiming(1, { duration: 800, easing: Easing.inOut(Easing.ease) }), -1, true);
  }, [reduce]);
  const spinStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value}deg` }] }));
  const bobStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -3 * bob.value }] }));
  const m = Math.round(size * 0.58);
  const r = size / 2 - 1.5;
  const c = 2 * Math.PI * r;

  return (
    <View style={{ alignItems: 'center', gap: 18 }}>
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size} style={{ position: 'absolute' }}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={dark ? 'rgba(255,255,255,0.07)' : '#EAE4DE'} strokeWidth={2.5} fill="none" />
        </Svg>
        <Animated.View style={[{ position: 'absolute', width: size, height: size }, spinStyle]}>
          <Svg width={size} height={size}>
            <Defs>
              <SvgGrad id={gid} x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor={palette.ember} stopOpacity={0} />
                <Stop offset="1" stopColor={palette.emberLight} />
              </SvgGrad>
            </Defs>
            <Circle cx={size / 2} cy={size / 2} r={r} stroke={`url(#${gid})`} strokeWidth={3} strokeLinecap="round" fill="none"
              strokeDasharray={`${c * 0.55} ${c}`} />
          </Svg>
        </Animated.View>
        {[0, 1, 2].map(i => <Bubble key={i} i={i} size={size} m={m} reduce={reduce} />)}
        <Animated.View style={[{ position: 'absolute', left: (size - m) / 2, top: (size - m) / 2 }, bobStyle]}>
          <Mark size={m} />
        </Animated.View>
      </View>
      {label ? <Text style={{ fontFamily: 'Montserrat_700Bold', fontSize: 10, letterSpacing: 2.8, textTransform: 'uppercase', color: dark ? 'rgba(255,255,255,0.7)' : '#8A8F96' }}>{label}</Text> : null}
    </View>
  );
}

function Bubble({ i, size, m, reduce }: { i: number; size: number; m: number; reduce: boolean | null }) {
  const t = useSharedValue(0);
  useEffect(() => { if (!reduce) t.value = withDelay(i * 400, withRepeat(withTiming(1, { duration: 1500, easing: Easing.out(Easing.ease) }), -1)); }, [reduce]);
  const st = useAnimatedStyle(() => ({ opacity: t.value < 0.25 ? t.value * 4 : 1 - (t.value - 0.25) / 0.75, transform: [{ translateY: -18 * t.value }, { scale: 0.5 + 0.5 * t.value }] }));
  const d = Math.max(3, size * 0.055);
  return <Animated.View style={[{ position: 'absolute', left: size / 2 - 10 + i * 8, top: (size - m) / 2 - 4, width: d, height: d, borderRadius: d, backgroundColor: palette.emberLight }, st]} />;
}
