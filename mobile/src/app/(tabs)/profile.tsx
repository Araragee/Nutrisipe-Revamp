import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import Animated from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar, Empty, Icon, RoundButton, Txt } from '../../components/ui';
import { PhotoFade, Tilt } from '../../components/FeedCard';
import { accountApi } from '../../api/account';
import { ProfileTab, useMe, useUserPosts } from '../../api/queries';
import { assetUrl, errorMessage } from '../../api/client';
import { formatCount, initials, toCard } from '../../lib/recipe';
import { fmt } from '../../lib/date';
import { useConfirm } from '../../hooks/useConfirm';
import { useAuth } from '../../stores/auth';
import { toast } from '../../stores/ui';
import { useTheme } from '../../theme/ThemeProvider';
import { palette } from '../../theme/tokens';

const TABS: { key: ProfileTab; label: string }[] = [
  { key: 'recipes', label: 'Recipes' },
  { key: 'saved', label: 'Saved' },
  { key: 'liked', label: 'Liked' },
];

export default function Profile() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const me = useMe()!;
  const confirm = useConfirm();
  const [tab, setTab] = useState<ProfileTab>('recipes');
  const lists = { recipes: useUserPosts(me.id, 'recipes'), saved: useUserPosts(me.id, 'saved'), liked: useUserPosts(me.id, 'liked') };
  const active = lists[tab];
  const cards = useMemo(() => (active.data?.posts ?? []).map(toCard), [active.data]);
  const mosaic = useMemo(() => [...(lists.recipes.data?.posts ?? []), ...(lists.liked.data?.posts ?? [])].slice(0, 6).map((p) => assetUrl(p.imageUrl)), [lists.recipes.data, lists.liked.data]);

  const signOut = async () => {
    if (!(await confirm({ title: 'Sign out?', message: 'You can sign back in any time.', confirmLabel: 'Sign out', danger: true }))) return;
    try {
      await accountApi.logout();
      useAuth.getState().setUser(null);
      router.replace('/');
    } catch (error) {
      toast(errorMessage(error));
    }
  };

  const stats = [
    { v: lists.recipes.data?.total ?? 0, l: 'Recipes' },
    { v: me.followerCount, l: 'Followers' },
    { v: me.followingCount, l: 'Following' },
  ];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ paddingBottom: 120 }} stickyHeaderIndices={[2]}>
      {/* Cover: blurred mosaic of the user's dishes */}
      <View style={{ height: 210, overflow: 'hidden', backgroundColor: t.bg2 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', opacity: 0.75 }}>
          {mosaic.map((u, i) => <Image key={i} source={u} blurRadius={16} style={{ width: '33.34%', height: 105 }} contentFit="cover" />)}
        </View>
        <LinearGradient colors={['transparent', t.bg]} locations={[0.3, 1]} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        <View style={{ position: 'absolute', top: insets.top + 12, right: 20, flexDirection: 'row', gap: 8 }}>
          {me.role === 'ADMIN' && (
            <RoundButton label="Admin" onPress={() => router.push('/admin')}>
              <Icon name="shield" color={t.text} />
            </RoundButton>
          )}
          <RoundButton label="New recipe" onPress={() => router.push('/create')}>
            <Icon name="plus" color={t.text} />
          </RoundButton>
          <RoundButton label="Settings" onPress={() => router.push('/settings')}>
            <Icon name="settings" color={t.text} />
          </RoundButton>
        </View>
      </View>

      <View style={{ marginTop: -62, paddingHorizontal: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <Avatar name={initials(me.displayName)} url={assetUrl(me.avatarUrl)} size={104} border={t.bg} />
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
            <Pressable onPress={() => router.push('/edit-profile')} style={{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: t.border, backgroundColor: t.surface }}>
              <Txt f="i6" size={12}>Edit profile</Txt>
            </Pressable>
            <Pressable onPress={signOut} accessibilityLabel="Sign out" style={{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: t.border }}>
              <Txt f="i6" size={12} color={t.text2}>Sign out</Txt>
            </Pressable>
          </View>
        </View>
        <Txt f="m8" size={27} style={{ marginTop: 12, letterSpacing: -0.5 }}>{me.displayName}</Txt>
        <Txt f="i5" size={13} color={t.text3} style={{ marginTop: 2 }}>@{me.username} · Joined {fmt(new Date(me.createdAt), { month: 'long', year: 'numeric' })}</Txt>
        {me.bio ? <Txt size={14} color={t.text2} style={{ marginTop: 10, lineHeight: 21 }}>{me.bio}</Txt> : null}
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
          {stats.map((s) => (
            <View key={s.l} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border }}>
              <Txt f="m8" size={15}>{formatCount(s.v)}</Txt>
              <Txt f="m7" size={9} color={t.text3} style={{ letterSpacing: 1.2, textTransform: 'uppercase' }}>{s.l}</Txt>
            </View>
          ))}
        </View>
      </View>

      <View style={{ backgroundColor: t.bg }}>
        <View style={{ flexDirection: 'row', marginTop: 18, paddingHorizontal: 20, borderBottomWidth: 1, borderColor: t.border }}>
          {TABS.map((x) => {
            const on = x.key === tab;
            const count = lists[x.key].data?.total;
            return (
              <Pressable key={x.key} onPress={() => setTab(x.key)} accessibilityRole="tab" accessibilityState={{ selected: on }}
                style={{ flex: 1, alignItems: 'center', paddingVertical: 12, borderBottomWidth: 2, borderColor: on ? palette.ember : 'transparent', marginBottom: -1, flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
                <Txt f="m7" size={11} color={on ? palette.ember : t.text3} style={{ letterSpacing: 1.6, textTransform: 'uppercase' }}>{x.label}</Txt>
                {count != null && (
                  <View style={{ paddingHorizontal: 6, paddingVertical: 1, borderRadius: 999, backgroundColor: on ? t.soft : t.bg2 }}>
                    <Txt f="i7" size={10} color={on ? palette.ember : t.text3}>{count}</Txt>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={{ padding: 14, paddingTop: 16 }}>
        {active.isLoading ? <ActivityIndicator color={palette.ember} style={{ marginTop: 20 }} /> : !cards.length ? (
          <Empty title="Nothing yet" body={tab === 'recipes' ? 'Recipes you share show up here.' : tab === 'saved' ? 'Tap the bookmark on any recipe to save it.' : 'Recipes you like show up here.'} />
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {cards.map((c) => (
              <Tilt key={c.id} label={c.title} radius={20} onPress={() => router.push(`/recipe/${c.id}`)} style={{ width: '48.4%', aspectRatio: 4 / 5 }}>
                {({ img, text }) => (
                  <>
                    <Animated.View style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, img]}>
                      <Image source={c.img} style={{ flex: 1 }} contentFit="cover" />
                    </Animated.View>
                    <PhotoFade />
                    <Animated.View style={[{ position: 'absolute', left: 12, right: 12, bottom: 12, gap: 3 }, text]}>
                      <Txt f="m7" size={13} color="#fff" lines={2}>{c.title}</Txt>
                      <Txt f="i5" size={11} color="rgba(255,255,255,.8)">{c.kcal ? `${c.kcal} kcal · ` : ''}♥ {formatCount(c.likes)}</Txt>
                    </Animated.View>
                  </>
                )}
              </Tilt>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}
