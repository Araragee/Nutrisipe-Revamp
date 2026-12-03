import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Empty, Glass, H1, Icon, Txt, font, useCardShadow } from '../../components/ui';
import { PhotoFade } from '../../components/FeedCard';
import { PersonRow, RecipeRow } from '../../components/Rows';
import { SearchType, useFeed, useSearch, useTrendingTags } from '../../api/queries';
import { Category, inCategory, toCard } from '../../lib/recipe';
import { haptic } from '../../lib/haptics';
import { useTheme } from '../../theme/ThemeProvider';
import { palette } from '../../theme/tokens';

const FILTERS: { key: SearchType; label: string; placeholder: string }[] = [
  { key: 'all', label: 'All', placeholder: 'Try ‘adobo’, ‘salmon’, or a tag…' },
  { key: 'recipes', label: 'Recipes', placeholder: 'Try ‘adobo’, ‘salmon’, or a tag…' },
  { key: 'people', label: 'People', placeholder: 'Search chefs by name or @username…' },
  { key: 'pantry', label: 'My pantry', placeholder: 'List what you have: avocado, rice…' },
];
type Nutri = 'any' | 'light' | 'protein';
const NUTRI: { key: Nutri; label: string }[] = [
  { key: 'any', label: 'Any' },
  { key: 'light', label: 'Under 500 kcal' },
  { key: 'protein', label: 'High protein' },
];
const CRAVINGS: Category[] = ['Vegan', 'High Protein', 'Breakfast', 'Dessert'];

function useDebounced<T>(v: T, ms = 300) {
  const [d, setD] = useState(v);
  useEffect(() => { const id = setTimeout(() => setD(v), ms); return () => clearTimeout(id); }, [v, ms]);
  return d;
}

export default function Explore() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const shadow = useCardShadow();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<SearchType>('all');
  const [nutri, setNutri] = useState<Nutri>('any');
  const dq = useDebounced(q.trim());
  const search = useSearch(dq, filter);
  const feed = useFeed('forYou'); // browse state + nutrition-only results
  const tags = useTrendingTags();

  const all = useMemo(() => (feed.data ?? []).map(toCard), [feed.data]);
  const passNutri = (c: { kcal: number; p: number }) => nutri === 'any' || (nutri === 'light' ? c.kcal > 0 && c.kcal < 500 : c.p >= 25);
  const searching = dq.length >= 2;
  const showBrowse = !searching && (nutri === 'any' || filter === 'people');
  const recipes = useMemo(
    () => (searching ? (search.data?.posts ?? []).map(toCard) : all).filter(passNutri),
    [searching, search.data, all, nutri],
  );
  const people = searching && filter !== 'recipes' && filter !== 'pantry' ? search.data?.users ?? [] : [];
  const trending = useMemo(() => [...all].sort((a, b) => b.likes - a.likes).slice(0, 5), [all]);

  const open = (id: string) => router.push(`/recipe/${id}`);
  const placeholder = FILTERS.find((f) => f.key === filter)!.placeholder;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: 120 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      <View style={{ paddingHorizontal: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: t.soft, borderRadius: 999, paddingVertical: 5, paddingHorizontal: 10, marginBottom: 10 }}>
          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: palette.ember }} />
          <Txt f="m7" size={10} color={palette.ember} style={{ letterSpacing: 1.6 }}>DISCOVER</Txt>
        </View>
        <H1 size={30}>Explore</H1>
        <Txt size={14} color={t.text2} style={{ marginTop: 6 }}>Search recipes, follow chefs, find dishes shaped for your taste.</Txt>

        <View style={[{ marginTop: 18, height: 52, borderRadius: 16, borderWidth: 1.5, borderColor: t.border, backgroundColor: t.surface, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 8, gap: 10 }, shadow]}>
          <Icon name="search" size={20} color={t.text3} />
          <TextInput value={q} onChangeText={setQ} placeholder={placeholder} placeholderTextColor={t.text3} returnKeyType="search" autoCorrect={false} autoCapitalize="none"
            accessibilityLabel="Search" style={{ flex: 1, height: '100%', fontFamily: font.i5, fontSize: 15, color: t.text, outlineWidth: 0 }} />
          {q ? (
            <Pressable onPress={() => setQ('')} accessibilityLabel="Clear search" hitSlop={8} style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: t.bg2, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="x" size={14} color={t.text2} stroke={2.2} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingTop: 14 }}>
        {FILTERS.map((f) => {
          const active = f.key === filter;
          return (
            <Pressable key={f.key} onPress={() => { haptic.select(); setFilter(f.key); }} accessibilityState={{ selected: active }}
              style={{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1.5, borderColor: active ? palette.ember : t.border, backgroundColor: active ? palette.ember : 'transparent' }}>
              <Txt f="m7" size={10.5} color={active ? '#fff' : t.text2} style={{ letterSpacing: 1, textTransform: 'uppercase' }}>{f.label}</Txt>
            </Pressable>
          );
        })}
      </ScrollView>

      {filter !== 'people' && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingTop: 10 }}>
          {NUTRI.map((n) => {
            const active = n.key === nutri;
            return (
              <Pressable key={n.key} onPress={() => { haptic.select(); setNutri(n.key); }} accessibilityState={{ selected: active }}
                style={{ paddingVertical: 7, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: active ? t.text : t.border, backgroundColor: active ? t.text : t.surface }}>
                <Txt f="i6" size={12} color={active ? t.bg : t.text2}>{n.label}</Txt>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      {showBrowse ? (
        <>
          <View style={{ paddingHorizontal: 20, paddingTop: 22 }}>
            {!!tags.data?.length && (
              <>
                <Txt f="m7" size={11} color={t.text3} style={{ letterSpacing: 1.8, marginBottom: 10 }}>TRENDING TAGS</Txt>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {tags.data.map((tag) => (
                    <Pressable key={tag.name} onPress={() => setQ(tag.name)} style={{ paddingVertical: 7, paddingHorizontal: 12, borderRadius: 999, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border }}>
                      <Txt f="i6" size={12} color={t.text2}>#{tag.name}</Txt>
                    </Pressable>
                  ))}
                </View>
              </>
            )}
            <Txt f="m7" size={11} color={t.text3} style={{ letterSpacing: 1.8, marginTop: 26, marginBottom: 10 }}>BROWSE BY CRAVING</Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {CRAVINGS.map((c) => {
                const matches = all.filter((r) => inCategory(r, c));
                return (
                  <Pressable key={c} onPress={() => router.navigate({ pathname: '/(tabs)', params: { cat: c } })} accessibilityLabel={`${c} recipes`}
                    style={[{ width: '48.5%', height: 104, borderRadius: 20, overflow: 'hidden', backgroundColor: palette.imageBase }, shadow]}>
                    {matches[0]?.img ? <Image source={matches[0].img} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} contentFit="cover" /> : null}
                    <PhotoFade />
                    <View style={{ position: 'absolute', left: 12, bottom: 10 }}>
                      <Txt f="m8" size={15} color="#fff">{c}</Txt>
                      <Txt f="i5" size={11} color="rgba(255,255,255,.8)">{matches.length} recipes</Txt>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
          {!!trending.length && (
            <>
              <Txt f="m7" size={11} color={t.text3} style={{ letterSpacing: 1.8, marginTop: 26, marginBottom: 10, paddingHorizontal: 20 }}>TRENDING THIS WEEK</Txt>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 20, paddingBottom: 8 }}>
                {trending.map((r, i) => (
                  <Pressable key={r.id} onPress={() => open(r.id)} style={{ width: 148, gap: 8 }} accessibilityLabel={r.title}>
                    <View style={[{ height: 184, borderRadius: 20, overflow: 'hidden', backgroundColor: palette.imageBase }, shadow]}>
                      <Image source={r.img} style={{ flex: 1 }} contentFit="cover" />
                      <View style={{ position: 'absolute', top: 8, left: 8, width: 26, height: 26, borderRadius: 13, overflow: 'hidden' }}>
                        <Glass bg="rgba(0,0,0,.45)" style={{ flex: 1 }}>
                          <Txt f="m8" size={11} color="#fff">{i + 1}</Txt>
                        </Glass>
                      </View>
                    </View>
                    <Txt f="m7" size={13} style={{ lineHeight: 16 }} lines={2}>{r.title}</Txt>
                    <Txt f="i5" size={11} color={t.text3} style={{ marginTop: -4 }}>{r.kcal} kcal · {r.time}</Txt>
                  </Pressable>
                ))}
              </ScrollView>
            </>
          )}
        </>
      ) : (
        <View style={{ paddingHorizontal: 20, paddingTop: 20, gap: 10 }}>
          {searching && search.isLoading ? (
            <ActivityIndicator color={palette.ember} style={{ marginTop: 20 }} />
          ) : (
            <>
              {filter !== 'people' && (
                <Txt f="i5" size={12} color={t.text3}>
                  {recipes.length} recipe{recipes.length === 1 ? '' : 's'}{searching ? ` for “${dq}”` : ''}
                </Txt>
              )}
              {filter !== 'people' && recipes.map((c) => <RecipeRow key={c.id} card={c} onPress={() => open(c.id)} />)}
              {people.length > 0 && filter === 'all' && <Txt f="m7" size={11} color={t.text3} style={{ letterSpacing: 1.8, marginTop: 14 }}>PEOPLE</Txt>}
              {people.map((u) => <PersonRow key={u.id} user={u} />)}
              {!recipes.length && !people.length && (
                <Empty title="No matches" body={filter === 'pantry' ? 'Try fewer ingredients, separated by commas.' : 'Try a different word or filter.'} />
              )}
            </>
          )}
        </View>
      )}
    </ScrollView>
  );
}
