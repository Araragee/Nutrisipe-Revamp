import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Eyebrow, H1, Icon, StackedBar, Txt, useCardShadow } from '../../components/ui';
import { RecipePicker, cap, sheetGone } from '../../components/Pickers';
import { useGrocery, usePlanMutations, usePlans } from '../../api/queries';
import { MEAL_SLOTS, MealPlan, MealSlot } from '../../api/types';
import { macroShares, toCard, type Card } from '../../lib/recipe';
import { fmt, todayIndex, weekOf, ymd } from '../../lib/date';
import { haptic } from '../../lib/haptics';
import { useConfirm } from '../../hooks/useConfirm';
import { toast } from '../../stores/ui';
import { useTheme } from '../../theme/ThemeProvider';
import { palette } from '../../theme/tokens';

type Planned = { plan: MealPlan; card: Card };

export default function Plan() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const shadow = useCardShadow();
  const confirm = useConfirm();
  const { days, from, to } = weekOf();
  const plans = usePlans(from, to);
  const grocery = useGrocery(from, to);
  const { add, remove } = usePlanMutations();
  const [sel, setSel] = useState(todayIndex());
  const [picker, setPicker] = useState<MealSlot | null>(null);

  const byDay = useMemo(() => {
    const keys = days.map(ymd);
    const out = days.map(() => ({} as Record<MealSlot, Planned[]>));
    for (const plan of plans.data ?? []) {
      const i = keys.indexOf(plan.date.slice(0, 10));
      if (i < 0 || !plan.post) continue;
      (out[i]![plan.slot] ??= []).push({ plan, card: toCard(plan.post) });
    }
    return out;
  }, [plans.data, from]);

  const dayMeals = (i: number) => MEAL_SLOTS.flatMap((s) => byDay[i]?.[s] ?? []);
  const sum = (list: Planned[]) => list.reduce((a, { card }) => ({ kcal: a.kcal + card.kcal, p: a.p + card.p, c: a.c + card.c, f: a.f + card.f }), { kcal: 0, p: 0, c: 0, f: 0 });
  const today = sum(dayMeals(sel));
  const plannedDays = days.map((_, i) => dayMeals(i)).filter((l) => l.length);
  const week = sum(plannedDays.flat());
  const n = plannedDays.length || 1;
  const avg = { kcal: Math.round(week.kcal / n), p: Math.round(week.p / n), c: Math.round(week.c / n), f: Math.round(week.f / n) };
  const shares = macroShares(avg.p, avg.c, avg.f);

  const removeMeal = async ({ plan, card }: Planned) => {
    if (!(await confirm({ title: 'Remove this meal?', message: `“${card.title}” will come off ${fmt(days[sel]!, { weekday: 'long' })} ${plan.slot}.`, confirmLabel: 'Remove', danger: true }))) return;
    remove.mutate([plan.id]);
  };
  const addMeal = async (c: Card) => {
    const slot = picker!;
    const dayName = fmt(days[sel]!, { weekday: 'long' });
    setPicker(null);
    await sheetGone();
    if (!(await confirm({ title: 'Add to meal plan?', message: `“${c.title}” for ${dayName} ${slot}.`, confirmLabel: 'Add' }))) return;
    add.mutate({ postId: c.id, date: ymd(days[sel]!), slot }, { onSuccess: () => { haptic.light(); toast(`Added to ${dayName} ${slot}`); } });
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: 120, paddingHorizontal: 20 }}
        refreshControl={<RefreshControl refreshing={plans.isRefetching} onRefresh={() => { plans.refetch(); }} tintColor={palette.ember} />}>
        <Eyebrow color={palette.ember}>Meal plan</Eyebrow>
        <View style={{ marginTop: 6 }}><H1 size={28}>This week's meals</H1></View>
        <Txt f="i5" size={14} color={t.text2} style={{ marginTop: 4 }}>{fmt(days[0]!, { month: 'short', day: 'numeric' })} – {fmt(days[6]!, { month: 'short', day: 'numeric' })}</Txt>

        <View style={{ flexDirection: 'row', gap: 5, marginTop: 16 }}>
          {days.map((d, i) => {
            const active = i === sel;
            const has = dayMeals(i).length > 0;
            return (
              <Pressable key={i} onPress={() => { haptic.select(); setSel(i); }} accessibilityState={{ selected: active }} accessibilityLabel={fmt(d, { weekday: 'long', month: 'long', day: 'numeric' })}
                style={[{ flex: 1, paddingVertical: 8, borderRadius: 14, alignItems: 'center', gap: 2, backgroundColor: active ? palette.ember : t.surface, borderWidth: 1, borderColor: active ? palette.ember : t.border }, !active && shadow]}>
                <Txt f="i6" size={10} color={active ? 'rgba(255,255,255,.9)' : t.text3}>{fmt(d, { weekday: 'short' })}</Txt>
                <Txt f="m8" size={16} color={active ? '#fff' : t.text}>{d.getDate()}</Txt>
                <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: has ? (active ? '#fff' : palette.ember) : 'transparent' }} />
              </Pressable>
            );
          })}
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 20 }}>
          <View>
            <Txt f="m8" size={20}>{fmt(days[sel]!, { weekday: 'long' })}</Txt>
            <Txt f="i5" size={12} color={t.text3}>{dayMeals(sel).length} meal{dayMeals(sel).length === 1 ? '' : 's'} · {today.kcal.toLocaleString()} kcal</Txt>
          </View>
          {today.kcal > 0 && <StackedBar p={today.p} c={today.c} f={today.f} />}
        </View>

        {plans.isLoading ? <ActivityIndicator color={palette.ember} style={{ marginTop: 30 }} /> : MEAL_SLOTS.map((slot) => (
          <View key={slot} style={{ marginTop: 18, gap: 8 }}>
            <Eyebrow>{slot}</Eyebrow>
            {(byDay[sel]?.[slot] ?? []).map((m) => (
              <Pressable key={m.plan.id} onPress={() => router.push(`/recipe/${m.card.id}`)} accessibilityLabel={m.card.title}
                style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, borderRadius: 18, backgroundColor: t.surface }, shadow]}>
                <Image source={m.card.img} style={{ width: 56, height: 56, borderRadius: 13, backgroundColor: palette.imageBase }} contentFit="cover" />
                <View style={{ flex: 1 }}>
                  <Txt f="m7" size={14} lines={1}>{m.card.title}</Txt>
                  <Txt f="i5" size={12} color={t.text3}>{m.card.kcal} kcal · {m.card.p}g P · {m.card.time}</Txt>
                </View>
                <Pressable onPress={() => removeMeal(m)} hitSlop={8} accessibilityLabel={`Remove ${m.card.title}`} style={{ padding: 8 }}>
                  <Icon name="x" size={16} color={t.text2} stroke={2} />
                </Pressable>
              </Pressable>
            ))}
            <Pressable onPress={() => setPicker(slot)} accessibilityRole="button"
              style={{ height: 44, borderRadius: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: t.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              <Icon name="plus" size={15} color={t.text3} stroke={2} />
              <Txt f="i6" size={13} color={t.text3}>Add {cap(slot)}</Txt>
            </Pressable>
          </View>
        ))}

        <View style={[{ marginTop: 26, padding: 18, borderRadius: 24, backgroundColor: t.surface, gap: 12 }, shadow]}>
          <Eyebrow>Weekly macros</Eyebrow>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
            <Txt f="m9" size={28} style={{ letterSpacing: -0.8 }}>{avg.kcal.toLocaleString()}</Txt>
            <Txt f="i5" size={12} color={t.text3}>avg kcal / planned day</Txt>
          </View>
          {([['Protein', avg.p, shares.p, palette.protein], ['Carbs', avg.c, shares.c, palette.carbs], ['Fat', avg.f, shares.f, palette.fat]] as const).map(([label, g, share, color]) => (
            <View key={label} style={{ gap: 5 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Txt f="i6" size={12}>{label}</Txt>
                <Txt f="i5" size={12} color={t.text3}>{g}g/day · {Math.round(share * 100)}%</Txt>
              </View>
              <View style={{ height: 8, borderRadius: 4, backgroundColor: t.dark ? t.border : t.bg2, overflow: 'hidden' }}>
                <View style={{ width: `${Math.round(share * 100)}%`, height: '100%', borderRadius: 4, backgroundColor: color }} />
              </View>
            </View>
          ))}
          <Pressable onPress={() => router.navigate('/(tabs)/groceries')} accessibilityRole="button"
            style={{ marginTop: 4, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16, backgroundColor: t.soft }}>
            <Icon name="cart" size={20} color={palette.ember} />
            <View style={{ flex: 1 }}>
              <Txt f="m7" size={14} color={palette.ember}>Shopping list</Txt>
              <Txt f="i5" size={12} color={t.text2}>{grocery.data?.items.length ?? 0} ingredients from {grocery.data?.planCount ?? 0} meal{grocery.data?.planCount === 1 ? '' : 's'}</Txt>
            </View>
            <Icon name="chevronRight" size={16} color={palette.ember} stroke={2} />
          </Pressable>
        </View>
      </ScrollView>
      <RecipePicker open={!!picker} onClose={() => setPicker(null)} onPick={addMeal} title={picker ? `Add ${picker}` : ''} />
    </View>
  );
}
