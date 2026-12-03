import { useMemo, useState } from 'react';
import { isAxiosError } from 'axios';
import { ActivityIndicator, Platform, Pressable, ScrollView, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar, Empty, Glass, Icon, PrimaryButton, ToastHost, Txt, useCardShadow } from '../../components/ui';
import { PlanPicker, sheetGone } from '../../components/Pickers';
import { RecipeActions, type ModerationTarget } from '../../components/recipe/RecipeActions';
import { RecipeComments } from '../../components/recipe/RecipeComments';
import { RecipeRating } from '../../components/recipe/RecipeRating';
import { MacroRing } from '../../three/RingCanvas';
import { useMe, usePlanMutations, usePlans, usePost, useSaved } from '../../api/queries';
import { useRecipeLike } from '../../api/recipeSocial';
import { errorMessage } from '../../api/client';
import type { MealSlot, NutriGrade } from '../../api/types';
import { formatCount, macroShares, toCard } from '../../lib/recipe';
import { ingredientQuantity } from '../../lib/scaleQuantity';
import { fmt, weekOf, ymd } from '../../lib/date';
import { haptic } from '../../lib/haptics';
import { ConfirmProvider, useConfirm } from '../../hooks/useConfirm';
import { toast } from '../../stores/ui';
import { useTheme } from '../../theme/ThemeProvider';
import { palette } from '../../theme/tokens';

const GRADES: NutriGrade[] = ['A', 'B', 'C', 'D', 'E'];
const MAX_PLAN_SERVINGS = 50;
const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));

function GlassButton({ onPress, label, children }: { onPress: () => void; label: string; children: React.ReactNode }) {
  return (
    // 44pt + generous slop: sits in the sheet's drag zone, where a slightly moving tap gets cancelled by the native swipe
    <Pressable onPress={() => { haptic.select(); onPress(); }} accessibilityRole="button" accessibilityLabel={label} hitSlop={10}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, overflow: 'hidden', opacity: pressed ? 0.7 : 1, transform: [{ scale: pressed ? 0.92 : 1 }] })}>
      <Glass bg="rgba(0,0,0,.3)" style={{ flex: 1 }}>{children}</Glass>
    </Pressable>
  );
}

function ServingsButton({ decrease, disabled, onPress }: { decrease?: boolean; disabled: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button"
      accessibilityLabel={decrease ? 'Decrease servings' : 'Increase servings'} accessibilityState={{ disabled }}
      style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : 1 }}>
      <Icon name={decrease ? 'minus' : 'plus'} size={16} color={t.text} />
    </Pressable>
  );
}

// Own ConfirmProvider: the root one's <Modal> can't present over this native modal (iOS crash).
export default function RecipeRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ConfirmProvider><RecipeSheet key={id} id={id} /></ConfirmProvider>;
}

function RecipeSheet({ id }: { id: string }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const shadow = useCardShadow();
  const confirm = useConfirm();
  const me = useMe();
  const post = usePost(id);
  const [saved, toggleSaved] = useSaved(post.data);
  const like = useRecipeLike(id);
  const { days, from, to } = weekOf();
  const plans = usePlans(from, to);
  const { add, remove } = usePlanMutations();
  const [focus, setFocus] = useState(-1);
  const [picker, setPicker] = useState(false);
  const [targetServings, setTargetServings] = useState<number>();
  const [actions, setActions] = useState<ModerationTarget | null>(null);
  // save feedback: small pop + wiggle (reanimated skips it under Reduce Motion)
  const pop = useSharedValue(1);
  const tilt = useSharedValue(0);
  const saveStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }, { rotate: `${tilt.get()}deg` }] }));
  const heartPop = useSharedValue(1);
  const heartStyle = useAnimatedStyle(() => ({ transform: [{ scale: heartPop.get() }] }));

  const card = useMemo(() => (post.data ? toCard(post.data) : null), [post.data]);
  const verified = post.data?.recipe?.nutrition?.verified === true;
  const planned = useMemo(() => (plans.data ?? []).filter((p) => p.postId === id), [plans.data, id]);
  const plannedLabel = planned.map((p) => `${fmt(new Date(p.date.slice(0, 10) + 'T12:00:00'), { weekday: 'short' })} ${p.slot}`).join(', ');

  const unavailable = isAxiosError(post.error) && [403, 404].includes(post.error.response?.status ?? 0);
  if (!card || unavailable) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        {post.isError ? <Empty title="Recipe not found" body="It may have been removed." action={<PrimaryButton label="Close" onPress={close} height={44} style={{ marginTop: 10, alignSelf: 'stretch' }} />} /> : <ActivityIndicator color={palette.ember} />}
      </View>
    );
  }

  const recipe = card.post.recipe;
  const own = me?.id === card.post.userId;
  const liked = !!card.post.isLiked;
  const baseServings = recipe?.servings && recipe.servings > 0 ? recipe.servings : undefined;
  const servings = targetServings ?? (baseServings ? Math.min(baseServings, MAX_PLAN_SERVINGS) : undefined);
  const quantityFactor = servings && baseServings ? servings / baseServings : 1;
  const shares = macroShares(card.p, card.c, card.f);
  const legend = [
    { label: 'Protein', g: card.p, share: shares.p, color: palette.protein },
    { label: 'Carbs', g: card.c, share: shares.c, color: palette.carbs },
    { label: 'Fat', g: card.f, share: shares.f, color: palette.fat },
  ];

  const toggleSave = async () => {
    if (saved && !(await confirm({ title: 'Remove from saved?', message: `“${card.title}” will leave your saved recipes.`, confirmLabel: 'Remove', danger: true }))) return;
    haptic.light();
    if (!saved) {
      pop.set(withSequence(withTiming(1.14, { duration: 110 }), withSpring(1, { damping: 9, stiffness: 260 })));
      tilt.set(withSequence(withTiming(-7, { duration: 70 }), withTiming(6, { duration: 90 }), withTiming(-3, { duration: 80 }), withTiming(0, { duration: 70 })));
    }
    toast(saved ? 'Removed from saved' : 'Saved to your recipes');
    toggleSaved();
  };
  const toggleLike = () => {
    if (!me || like.isPending) return;
    haptic.light();
    if (!liked) {
      heartPop.set(withSequence(withTiming(1.12, { duration: 100 }), withSpring(1, { damping: 13, stiffness: 250 })));
    }
    like.mutate(!liked, { onError: (error) => toast(errorMessage(error)) });
  };
  const adjustServings = (delta: number) => {
    if (!servings) return;
    haptic.select();
    setTargetServings((current) => Math.max(1, Math.min(MAX_PLAN_SERVINGS, (current ?? servings) + delta)));
  };
  const unplan = async () => {
    if (!(await confirm({ title: 'Remove from meal plan?', message: `“${card.title}” comes off ${plannedLabel}.`, confirmLabel: 'Remove', danger: true }))) return;
    remove.mutate(planned.map((p) => p.id), { onSuccess: () => toast('Removed from your plan') });
  };
  const addToPlan = async (day: number, slot: MealSlot) => {
    const dayName = fmt(days[day]!, { weekday: 'long' });
    setPicker(false);
    await sheetGone();
    const portion = servings ? ` (${servings} ${servings === 1 ? 'serving' : 'servings'})` : '';
    if (!(await confirm({ title: 'Add to meal plan?', message: `“${card.title}” for ${dayName} ${slot}${portion}.`, confirmLabel: 'Add' }))) return;
    add.mutate({ postId: card.id, date: ymd(days[day]!), slot, servings }, { onSuccess: () => { haptic.light(); toast(`Added to ${dayName} ${slot}`); } });
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <StatusBar style="light" />
      <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 130 }}>
        <View style={{ height: 330, backgroundColor: palette.imageBase }}>
          <Image source={card.img} style={{ flex: 1 }} contentFit="cover" transition={200} />
        </View>

        <View style={{ marginTop: -32, borderTopLeftRadius: 32, borderTopRightRadius: 32, backgroundColor: t.bg, paddingHorizontal: 20, paddingTop: 10 }}>
          <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: t.border, marginBottom: 16 }} />
          {card.tags.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
              {card.tags.slice(0, 4).map((tag) => (
                <View key={tag} style={{ backgroundColor: t.soft, borderRadius: 999, paddingVertical: 4, paddingHorizontal: 10 }}>
                  <Txt f="m7" size={10} color={palette.ember} style={{ letterSpacing: 1, textTransform: 'uppercase' }}>{tag}</Txt>
                </View>
              ))}
            </View>
          )}
          <Txt f="m8" size={26} style={{ lineHeight: 30 }}>{card.title}</Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 }}>
            <Avatar name={card.initials} url={card.post.user?.avatarUrl} size={34} />
            <View style={{ flex: 1 }}>
              <Txt f="m7" size={14}>{card.author}</Txt>
              <Txt f="i5" size={12} color={t.text3}>{card.time}</Txt>
            </View>
            <Pressable onPress={toggleLike} disabled={!me || like.isPending} accessibilityRole="button"
              accessibilityLabel={`${liked ? 'Unlike' : 'Like'} recipe, ${card.likes} ${card.likes === 1 ? 'like' : 'likes'}`}
              accessibilityState={{ selected: liked, disabled: !me || like.isPending }}
              style={{ minHeight: 44, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Animated.View style={heartStyle}>
                <Icon name="heart" size={22} color={liked ? palette.ember : t.text2} fill={liked ? palette.ember : undefined} />
              </Animated.View>
              <Txt f="i6" size={13} color={t.text2}>{formatCount(card.likes)}</Txt>
            </Pressable>
          </View>
          {card.post.description ? <Txt size={15} color={t.text2} style={{ lineHeight: 24, marginTop: 14 }}>{card.post.description}</Txt> : null}

          {planned.length > 0 && (
            <View style={{ marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16, backgroundColor: t.soft }}>
              <Icon name="calendar" size={18} color={palette.ember} />
              <Txt f="i6" size={13} style={{ flex: 1 }} lines={2}>Planned for {plannedLabel}</Txt>
              <Pressable onPress={unplan} hitSlop={8}><Txt f="i7" size={12} color={palette.emberDeep}>Remove</Txt></Pressable>
            </View>
          )}

          {card.kcal > 0 && (
            <View style={[{ marginTop: 18, borderRadius: 24, backgroundColor: t.surface, padding: 16, borderWidth: 1, borderColor: t.border }, shadow]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Txt f="m7" size={11} color={t.text3} style={{ letterSpacing: 1.8 }}>PER SERVING</Txt>
                {card.nutri && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }} accessibilityLabel={`Nutri-Score ${card.nutri}`}>
                    {GRADES.map((g) => {
                      const on = g === card.nutri;
                      const c = palette.nutriscore[g];
                      return (
                        <View key={g} style={{ width: on ? 30 : 20, height: on ? 30 : 22, borderRadius: on ? 8 : 5, backgroundColor: c.bg, opacity: on ? 1 : 0.35, alignItems: 'center', justifyContent: 'center' }}>
                          <Txt f="m8" size={on ? 14 : 10} color={c.fg}>{g}</Txt>
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>
              <MacroRing kcal={card.kcal} p={card.p} c={card.c} f={card.f} focus={focus} />
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, marginBottom: 8 }}>
                <Icon name={verified ? 'shield' : 'ellipsis'} size={13} color={verified ? palette.ember : t.text3} />
                <Txt size={11} color={verified ? palette.ember : t.text3}>{verified ? 'Verified with nutritionist-approved data' : 'Entered by author · not reviewed'}</Txt>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {legend.map((m, i) => (
                  <Pressable key={m.label} onPress={() => { haptic.select(); setFocus(focus === i ? -1 : i); }} accessibilityState={{ selected: focus === i }}
                    style={{ flex: 1, padding: 10, borderRadius: 14, backgroundColor: focus === i ? t.bg2 : 'transparent' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: m.color }} />
                      <Txt f="i6" size={11} color={t.text2}>{m.label}</Txt>
                    </View>
                    <Txt f="m8" size={18} style={{ marginTop: 4 }}>{m.g}g</Txt>
                    <Txt f="i5" size={11} color={t.text3}>{Math.round(m.share * 100)}% of kcal</Txt>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          {!!recipe?.ingredients?.length && (
            <>
              <View style={{ marginTop: 26, marginBottom: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <Txt f="m8" size={18}>Ingredients</Txt>
                {servings !== undefined && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }} accessibilityLiveRegion="polite">
                    <ServingsButton decrease disabled={servings <= 1} onPress={() => adjustServings(-1)} />
                    <Txt f="i6" size={13}>{servings} {servings === 1 ? 'serving' : 'servings'}</Txt>
                    <ServingsButton disabled={servings >= MAX_PLAN_SERVINGS} onPress={() => adjustServings(1)} />
                  </View>
                )}
              </View>
              {recipe.ingredients.map((ing, i) => (
                <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderColor: t.border }}>
                  <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: palette.ember }} />
                  <Txt size={15} style={{ flex: 1 }}>{[ingredientQuantity(ing.quantity, ing.unit, quantityFactor), ing.name].filter(Boolean).join(' ')}</Txt>
                </View>
              ))}
            </>
          )}
          <RecipeRating postId={id} viewerId={own ? undefined : me?.id} average={card.rating} count={card.post.ratingCount} />
          <RecipeComments postId={id} viewerId={me?.id} onOptions={(comment) => setActions({
            report: { type: 'COMMENT', commentId: comment.id }, userId: comment.userId, name: comment.user.displayName,
          })} />
        </View>
      </ScrollView>

      {/* iOS page sheet starts below the status bar, so the device inset would push these down */}
      <View style={{ position: 'absolute', top: Platform.OS === 'ios' ? 20 : insets.top + 8, left: 20, right: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <GlassButton onPress={close} label="Close"><Icon name="chevronDown" size={20} color="#fff" stroke={2.2} /></GlassButton>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {me && !own && (
            <GlassButton label="Recipe options" onPress={() => setActions({
              report: { type: 'POST', postId: id }, userId: card.post.userId, name: card.author,
            })}><Icon name="ellipsis" size={22} color="#fff" /></GlassButton>
          )}
          <Animated.View style={saveStyle}>
            <GlassButton onPress={toggleSave} label={saved ? 'Remove from saved' : 'Save recipe'}>
              <Icon name="bookmark" size={19} color={saved ? palette.ember : '#fff'} fill={saved ? palette.ember : undefined} />
            </GlassButton>
          </Animated.View>
        </View>
      </View>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 12) + 6, backgroundColor: t.glass, borderTopWidth: 1, borderColor: t.border }}>
        <PrimaryButton label="Start cooking" onPress={() => router.push(`/cook/${card.id}`)} style={{ flex: 1 }} disabled={!recipe?.instructions?.length} />
        {planned.length ? (
          <Pressable onPress={unplan} accessibilityRole="button" style={{ height: 52, paddingHorizontal: 18, borderRadius: 14, borderWidth: 1.5, borderColor: palette.ember, backgroundColor: t.soft, alignItems: 'center', justifyContent: 'center' }}>
            <Txt f="m7" size={15} color={palette.emberDeep}>✓ Planned</Txt>
          </Pressable>
        ) : (
          <Pressable onPress={() => setPicker(true)} accessibilityRole="button" style={{ height: 52, paddingHorizontal: 22, borderRadius: 14, borderWidth: 1, borderColor: t.border, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center' }}>
            <Txt f="m7" size={15}>+ Plan</Txt>
          </Pressable>
        )}
      </View>

      <PlanPicker open={picker} onClose={() => setPicker(false)} onPick={addToPlan} title={card.title} />
      <RecipeActions target={actions} onClose={() => setActions(null)}
        onBlocked={(userId) => { if (userId === card.post.userId) close(); }} />
      {/* native modal covers the root ToastHost */}
      <ToastHost />
    </View>
  );
}
