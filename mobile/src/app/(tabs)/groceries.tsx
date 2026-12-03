import { useMemo } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Empty, Eyebrow, H1, Icon, PrimaryButton, Txt, useCardShadow } from '../../components/ui';
import { useGrocery } from '../../api/queries';
import type { GroceryItem } from '../../api/types';
import { weekOf } from '../../lib/date';
import { haptic } from '../../lib/haptics';
import { useConfirm } from '../../hooks/useConfirm';
import { toast, useChecks } from '../../stores/ui';
import { useTheme } from '../../theme/ThemeProvider';
import { palette } from '../../theme/tokens';

const keyOf = (i: GroceryItem) => `${i.name}|${i.unit}`.toLowerCase();
const qty = (i: GroceryItem) => (i.total ? `${i.total}${i.unit ? ` ${i.unit}` : ''}` : i.raw.join(' + '));

export default function Groceries() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const shadow = useCardShadow();
  const confirm = useConfirm();
  const { from, to } = weekOf();
  const list = useGrocery(from, to);
  const { checks, toggle, reset } = useChecks();

  const groups = useMemo(() => {
    const d = list.data;
    if (!d) return [];
    return d.categoriesOrder
      .map((cat) => ({ label: d.categoryLabels[cat] ?? cat, items: d.items.filter((i) => i.category === cat) }))
      .filter((g) => g.items.length);
  }, [list.data]);

  const items = list.data?.items ?? [];
  const done = items.filter((i) => checks[keyOf(i)]).length;

  const copy = async () => {
    const text = groups.map((g) => `${g.label}\n${g.items.map((i) => `${checks[keyOf(i)] ? '✓' : '•'} ${i.name} — ${qty(i)}`).join('\n')}`).join('\n\n');
    await Clipboard.setStringAsync(text);
    haptic.light();
    toast('Shopping list copied');
  };
  const resetChecks = async () => {
    if (await confirm({ title: 'Reset checks?', message: `Uncheck all ${done} items on your list.`, confirmLabel: 'Reset', danger: true })) reset();
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: 120, paddingHorizontal: 20 }}
      refreshControl={<RefreshControl refreshing={list.isRefetching} onRefresh={() => { list.refetch(); }} tintColor={palette.ember} />}>
      <Eyebrow color={palette.ember}>Groceries</Eyebrow>
      <View style={{ marginTop: 6 }}><H1 size={28}>Shopping list</H1></View>
      <Txt size={14} color={t.text2} style={{ marginTop: 6, lineHeight: 21 }}>Auto-compiled from your meal plan. Servings scaled per planned portion.</Txt>

      {list.isLoading ? <ActivityIndicator color={palette.ember} style={{ marginTop: 30 }} /> : !items.length ? (
        <View style={{ marginTop: 22 }}>
          <Empty title="Empty list" body="Add recipes to your meal plan to fill this up." action={<PrimaryButton label="Open meal plan" height={44} onPress={() => router.navigate('/(tabs)/plan')} style={{ marginTop: 10, alignSelf: 'stretch' }} />} />
        </View>
      ) : (
        <>
          <View style={[{ marginTop: 18, padding: 16, borderRadius: 24, backgroundColor: t.surface, gap: 12 }, shadow]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View>
                <Txt f="m8" size={18}>{items.length} items</Txt>
                <Txt f="i5" size={12} color={t.text3}>{list.data!.planCount} planned meal{list.data!.planCount === 1 ? '' : 's'} · {done} checked off</Txt>
              </View>
              <Pressable onPress={copy} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: t.border }}>
                <Icon name="copy" size={15} color={t.text2} />
                <Txt f="i6" size={12} color={t.text2}>Copy</Txt>
              </Pressable>
            </View>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: t.dark ? t.border : t.bg2, overflow: 'hidden' }}>
              <View style={{ width: `${(done / items.length) * 100}%`, height: '100%', backgroundColor: palette.ember, borderRadius: 3 }} />
            </View>
            {done > 0 && (
              <Pressable onPress={resetChecks} hitSlop={6} style={{ alignSelf: 'flex-start' }}>
                <Txt f="i6" size={12} color={palette.ember}>Reset checks</Txt>
              </Pressable>
            )}
          </View>

          {groups.map((g) => (
            <View key={g.label} style={{ marginTop: 22, gap: 8 }}>
              <Txt f="m8" size={11} color={palette.ember} style={{ letterSpacing: 2.8, textTransform: 'uppercase' }}>{g.label} · {g.items.length}</Txt>
              {g.items.map((i) => {
                const k = keyOf(i);
                const on = !!checks[k];
                const n = new Set(i.sources.map((s) => s.postId)).size;
                return (
                  <Pressable key={k} onPress={() => { haptic.select(); toggle(k); }} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
                    style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 18, backgroundColor: t.surface, opacity: on ? 0.5 : 1 }, shadow]}>
                    <View style={{ width: 20, height: 20, borderRadius: 6, borderWidth: 1.5, borderColor: on ? palette.ember : t.border, backgroundColor: on ? palette.ember : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                      {on && <Icon name="check" size={13} color="#fff" stroke={3} />}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Txt f="i7" size={14} style={{ textDecorationLine: on ? 'line-through' : 'none' }}>{i.name}</Txt>
                      <Txt f="i5" size={12} color={t.text3} lines={1}>{qty(i)} · for {n} recipe{n === 1 ? '' : 's'}</Txt>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}
