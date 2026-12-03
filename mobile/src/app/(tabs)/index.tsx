import { useMemo } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Mark, Wordmark } from '../../components/Logo';
import { Avatar, Chip, Empty, Icon, RoundButton, Txt, useCardShadow } from '../../components/ui';
import { FeedCard } from '../../components/FeedCard';
import { FeedScope, useFeed, useMe } from '../../api/queries';
import { CATEGORIES, Category, inCategory, initials, toCard } from '../../lib/recipe';
import { fmt, greeting } from '../../lib/date';
import { haptic } from '../../lib/haptics';
import { useThemeMode, useTheme } from '../../theme/ThemeProvider';
import { palette } from '../../theme/tokens';

const SCOPES: { key: FeedScope; label: string }[] = [
  { key: 'forYou', label: 'For You' },
  { key: 'following', label: 'Following' },
  { key: 'trending', label: 'Trending' },
];

export default function Discover() {
  const t = useTheme();
  const { setMode } = useThemeMode();
  const insets = useSafeAreaInsets();
  const shadow = useCardShadow();
  const me = useMe();
  // scope/category live in the URL so Explore's craving tiles can deep-link here
  const params = useLocalSearchParams<{ scope?: FeedScope; cat?: Category }>();
  const scope = params.scope ?? 'forYou';
  const cat = params.cat ?? 'All';
  const set = (p: { scope?: FeedScope; cat?: Category }) => { haptic.select(); router.setParams(p); };
  const feed = useFeed(scope);

  const cols = useMemo(() => {
    const cards = (feed.data ?? []).map(toCard).filter((c) => inCategory(c, cat));
    // masonry: drop each card in the currently shorter column
    const out: [typeof cards, typeof cards] = [[], []];
    const h = [0, 0];
    for (const c of cards) { const i = h[0]! <= h[1]! ? 0 : 1; out[i].push(c); h[i]! += 1 / c.aspect; }
    return out;
  }, [feed.data, cat]);

  const first = me?.displayName.split(' ')[0] ?? '';
  const open = (id: string) => router.push(`/recipe/${id}`);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: t.bg }}
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: 120 }}
      refreshControl={<RefreshControl refreshing={feed.isRefetching} onRefresh={() => { feed.refetch(); }} tintColor={palette.ember} />}
    >
      <View style={{ paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
          <Mark size={30} />
          <Wordmark size={19} color={t.text} accent={t.dark ? palette.emberLight : palette.ember} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <RoundButton label={t.dark ? 'Switch to light mode' : 'Switch to dark mode'} onPress={() => { haptic.select(); setMode(t.dark ? 'light' : 'dark'); }}>
            <Icon name={t.dark ? 'sun' : 'moon'} size={19} color={t.text} />
          </RoundButton>
          <Pressable onPress={() => router.navigate('/(tabs)/profile')} accessibilityLabel="Your profile">
            <Avatar name={initials(me?.displayName)} url={me?.avatarUrl} size={40} />
          </Pressable>
        </View>
      </View>

      <View style={{ paddingHorizontal: 20, paddingTop: 22 }}>
        <Txt f="i6" size={11} color={t.text3} style={{ letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 6 }}>
          {fmt(new Date(), { weekday: 'long', month: 'long', day: 'numeric' })}
        </Txt>
        <Txt f="m9" size={27} style={{ letterSpacing: -0.7, lineHeight: 31 }}>
          {greeting()}{first ? ', ' : ''}<Txt f="m9" size={27} color={palette.ember}>{first}</Txt>
        </Txt>
        <Txt size={14} color={t.text2} style={{ marginTop: 6 }}>Here's what's cooking in your world today.</Txt>
      </View>

      <View style={{ marginTop: 18, marginHorizontal: 20, flexDirection: 'row', gap: 4, padding: 4, borderRadius: 16, backgroundColor: t.bg2, alignSelf: 'flex-start' }}>
        {SCOPES.map((s) => {
          const active = s.key === scope;
          return (
            <Pressable key={s.key} onPress={() => set({ scope: s.key })} accessibilityState={{ selected: active }}
              style={[{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 12, backgroundColor: active ? t.surface : 'transparent' }, active && shadow]}>
              <Txt f="i6" size={13} color={active ? palette.ember : t.text2}>{s.label}</Txt>
            </Pressable>
          );
        })}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingVertical: 16 }}>
        {CATEGORIES.map((c) => <Chip key={c} label={c} active={c === cat} onPress={() => set({ cat: c })} />)}
      </ScrollView>

      {feed.isLoading ? (
        <ActivityIndicator color={palette.ember} style={{ marginTop: 40 }} />
      ) : feed.isError ? (
        <View style={{ paddingHorizontal: 20 }}><Empty title="Couldn't load the feed" body="Check your connection and pull to refresh." /></View>
      ) : !cols[0].length ? (
        <View style={{ paddingHorizontal: 20 }}>
          <Empty title="Nothing here yet" body={scope === 'following' ? 'Follow a few cooks to fill this up.' : 'Try another category.'} />
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 14 }}>
          {cols.map((col, i) => (
            <View key={i} style={{ flex: 1, gap: 12 }}>
              {col.map((c) => <FeedCard key={c.id} card={c} onPress={() => open(c.id)} />)}
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}
