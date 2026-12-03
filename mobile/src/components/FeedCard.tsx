import { ReactNode, useRef } from 'react';
import { GestureResponderEvent, Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, RadialGradient, Stop, Circle } from 'react-native-svg';
import { palette, motion } from '../theme/tokens';
import { Avatar, Glass, Icon, MacroPills, NutriBadge, Txt, useCardShadow } from './ui';
import { useSaved } from '../api/queries';
import { useConfirm } from '../hooks/useConfirm';
import { haptic } from '../lib/haptics';
import type { Card } from '../lib/recipe';

const SPRING = motion.spring;
const HL = 180; // highlight diameter

/** Press-and-move tilt (±12°), image/text parallax and a finger-following highlight. Springs back on release. */
export function Tilt({ children, onPress, radius = 22, style, label }: { children: (layers: { img: any; text: any }) => ReactNode; onPress: () => void; radius?: number; style?: any; label: string }) {
  const reduce = useReducedMotion();
  const shadow = useCardShadow();
  const size = useRef({ w: 1, h: 1 });
  const nx = useSharedValue(0); // -1..1
  const ny = useSharedValue(0);
  const hl = useSharedValue(0);
  const fx = useSharedValue(0);
  const fy = useSharedValue(0);

  const move = (e: GestureResponderEvent) => {
    if (reduce) return;
    const { locationX: x, locationY: y } = e.nativeEvent;
    nx.value = withTiming(Math.max(-1, Math.min(1, (x / size.current.w) * 2 - 1)), { duration: 80 });
    ny.value = withTiming(Math.max(-1, Math.min(1, (y / size.current.h) * 2 - 1)), { duration: 80 });
    fx.value = x; fy.value = y; hl.value = withTiming(1, { duration: 120 });
  };
  const release = () => { nx.value = withSpring(0, SPRING); ny.value = withSpring(0, SPRING); hl.value = withTiming(0, { duration: 250 }); };

  const card = useAnimatedStyle(() => ({
    transform: [{ perspective: 700 }, { rotateX: `${-ny.value * 12}deg` }, { rotateY: `${nx.value * 12}deg` }, { scale: 1 + 0.02 * Math.max(Math.abs(nx.value), Math.abs(ny.value)) }],
  }));
  const img = useAnimatedStyle(() => ({ transform: [{ translateX: -nx.value * 12 }, { translateY: -ny.value * 12 }, { scale: 1.1 + 0.06 * Math.max(Math.abs(nx.value), Math.abs(ny.value)) }] }));
  const text = useAnimatedStyle(() => ({ transform: [{ translateX: nx.value * 6 }, { translateY: ny.value * 6 }] }));
  const light = useAnimatedStyle(() => ({ opacity: hl.value, transform: [{ translateX: fx.value - HL / 2 }, { translateY: fy.value - HL / 2 }] }));

  return (
    <Animated.View style={[{ borderRadius: radius }, shadow, card, style]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        onLayout={(e) => { size.current = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height }; }}
        onTouchMove={move}
        onTouchEnd={release}
        onTouchCancel={release}
        style={{ flex: 1, borderRadius: radius, overflow: 'hidden', backgroundColor: palette.imageBase }}
      >
        {children({ img, text })}
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, width: HL, height: HL }, light]}>
          <Svg width={HL} height={HL}>
            <Defs>
              <RadialGradient id="hl" cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor="#fff" stopOpacity={0.28} />
                <Stop offset="1" stopColor="#fff" stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={HL / 2} cy={HL / 2} r={HL / 2} fill="url(#hl)" />
          </Svg>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

export const PhotoFade = () => (
  <LinearGradient pointerEvents="none" colors={['transparent', 'rgba(10,6,3,.32)', 'rgba(10,6,3,.88)']} locations={[0.28, 0.52, 1]} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
);

export function SaveButton({ card, size = 34 }: { card: Card; size?: number }) {
  const [saved, toggle] = useSaved(card.post);
  const confirm = useConfirm();
  const press = async () => {
    if (saved && !(await confirm({ title: 'Remove from saved?', message: `“${card.title}” will leave your saved recipes.`, confirmLabel: 'Remove', danger: true }))) return;
    haptic.light();
    toggle();
  };
  return (
    <Pressable onPress={press} hitSlop={6} accessibilityLabel={saved ? 'Remove from saved' : 'Save recipe'} style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden' }}>
      <Glass style={{ flex: 1 }}>
        <Icon name="bookmark" size={size * 0.5} color={saved ? palette.ember : '#fff'} fill={saved ? palette.ember : undefined} />
      </Glass>
    </Pressable>
  );
}

export function FeedCard({ card, onPress }: { card: Card; onPress: () => void }) {
  return (
    <Tilt onPress={onPress} label={card.title} style={{ aspectRatio: card.aspect }}>
      {({ img, text }) => (
        <>
          <Animated.View style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, img]}>
            <Image source={card.img} style={{ flex: 1 }} contentFit="cover" transition={200} />
          </Animated.View>
          <PhotoFade />
          <NutriBadge grade={card.nutri} style={{ position: 'absolute', top: 10, left: 10 }} />
          <View style={{ position: 'absolute', top: 10, right: 10 }}><SaveButton card={card} /></View>
          <Animated.View style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 12, gap: 7 }, text]}>
            {card.kcal ? <MacroPills kcal={card.kcal} p={card.p} onImage /> : null}
            <Txt f="m7" size={14} color="#fff" style={{ lineHeight: 17.5 }} lines={3}>{card.title}</Txt>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Avatar name={card.initials} url={card.post.user?.avatarUrl} size={20} />
              <Txt f="i5" size={11} color="rgba(255,255,255,.85)" style={{ flex: 1 }} lines={1}>{card.author}</Txt>
              {card.rating ? <Txt f="i6" size={11} color="rgba(255,255,255,.85)">★ {card.rating}</Txt> : null}
            </View>
          </Animated.View>
        </>
      )}
    </Tilt>
  );
}
