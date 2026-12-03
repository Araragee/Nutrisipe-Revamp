import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { Image } from 'expo-image';
import { Chip, PrimaryButton, Sheet, Txt } from './ui';
import { useTheme } from '../theme/ThemeProvider';
import { palette } from '../theme/tokens';
import { useFeed } from '../api/queries';
import { MEAL_SLOTS, MealSlot } from '../api/types';
import { toCard, type Card } from '../lib/recipe';
import { fmt, todayIndex, weekOf } from '../lib/date';

/** iOS won't present a Modal while another is still animating out. */
export const sheetGone = () => new Promise((r) => setTimeout(r, 350));

export const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);

/** Day + meal chips → onPick(dayIndex, slot). Used from the Recipe sheet's "+ Plan". */
export function PlanPicker({ open, onClose, onPick, title }: { open: boolean; onClose: () => void; onPick: (day: number, slot: MealSlot) => void; title: string }) {
  const t = useTheme();
  const { days } = weekOf();
  const [day, setDay] = useState(todayIndex());
  const [slot, setSlot] = useState<MealSlot>('dinner');
  return (
    <Sheet open={open} onClose={onClose} title="Add to meal plan">
      <View style={{ paddingHorizontal: 22, gap: 14 }}>
        <Txt size={14} color={t.text2} lines={1}>{title}</Txt>
        <Txt f="m7" size={11} color={t.text3} style={{ letterSpacing: 1.8 }}>DAY</Txt>
        <View style={{ flexDirection: 'row', gap: 5 }}>
          {days.map((d, i) => {
            const active = i === day;
            return (
              <Pressable key={i} onPress={() => setDay(i)} accessibilityState={{ selected: active }}
                style={{ flex: 1, paddingVertical: 9, borderRadius: 14, alignItems: 'center', backgroundColor: active ? palette.ember : t.surface, borderWidth: 1, borderColor: active ? palette.ember : t.border }}>
                <Txt f="i6" size={10} color={active ? '#fff' : t.text3}>{fmt(d, { weekday: 'short' })}</Txt>
                <Txt f="m8" size={15} color={active ? '#fff' : t.text}>{d.getDate()}</Txt>
              </Pressable>
            );
          })}
        </View>
        <Txt f="m7" size={11} color={t.text3} style={{ letterSpacing: 1.8 }}>MEAL</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {MEAL_SLOTS.map((s) => <Chip key={s} label={cap(s)} active={s === slot} onPress={() => setSlot(s)} />)}
        </View>
        <PrimaryButton label="Add to meal plan" onPress={() => onPick(day, slot)} style={{ marginTop: 8 }} />
      </View>
    </Sheet>
  );
}

/** Recipe list sheet. Used by the Plan tab's "+ Add {slot}". */
export function RecipePicker({ open, onClose, onPick, title }: { open: boolean; onClose: () => void; onPick: (c: Card) => void; title: string }) {
  const t = useTheme();
  const feed = useFeed('forYou');
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {feed.isLoading ? <ActivityIndicator color={palette.ember} style={{ margin: 30 }} /> : (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 22, gap: 8, paddingBottom: 8 }}>
          {(feed.data ?? []).map(toCard).map((c) => (
            <Pressable key={c.id} onPress={() => onPick(c)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, borderRadius: 18, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border }}>
              <Image source={c.img} style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: palette.imageBase }} contentFit="cover" />
              <View style={{ flex: 1 }}>
                <Txt f="m7" size={14} lines={1}>{c.title}</Txt>
                <Txt f="i5" size={12} color={t.text3}>{c.kcal} kcal · {c.p}g P · {c.time}</Txt>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </Sheet>
  );
}
