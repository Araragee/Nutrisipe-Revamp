import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { Avatar, MacroPills, NutriBadge, Txt, useCardShadow } from './ui';
import { useTheme } from '../theme/ThemeProvider';
import { palette } from '../theme/tokens';
import { useFollowing } from '../api/queries';
import { useConfirm } from '../hooks/useConfirm';
import { haptic } from '../lib/haptics';
import { initials, type Card } from '../lib/recipe';
import { assetUrl } from '../api/client';
import type { UserBasic } from '../api/types';

export function RecipeRow({ card, onPress }: { card: Card; onPress: () => void }) {
  const t = useTheme();
  const shadow = useCardShadow();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={card.title}
      style={[{ flexDirection: 'row', gap: 12, padding: 10, borderRadius: 20, backgroundColor: t.surface, alignItems: 'center' }, shadow]}>
      <Image source={card.img} style={{ width: 72, height: 72, borderRadius: 14, backgroundColor: palette.imageBase }} contentFit="cover" />
      <View style={{ flex: 1, gap: 4 }}>
        <Txt f="m7" size={14} lines={2}>{card.title}</Txt>
        <Txt f="i5" size={12} color={t.text3} lines={1}>{card.author}{card.time !== '—' ? ` · ${card.time}` : ''}</Txt>
        {card.kcal ? <MacroPills kcal={card.kcal} p={card.p} /> : null}
      </View>
      <NutriBadge grade={card.nutri} />
    </Pressable>
  );
}

export function PersonRow({ user }: { user: UserBasic }) {
  const t = useTheme();
  const shadow = useCardShadow();
  const [following, toggle] = useFollowing(user);
  const confirm = useConfirm();
  const press = async () => {
    if (following && !(await confirm({ title: `Unfollow ${user.displayName}?`, message: 'Their recipes will stop showing in your Following feed.', confirmLabel: 'Unfollow', danger: true }))) return;
    haptic.light();
    toggle();
  };
  return (
    <View style={[{ flexDirection: 'row', gap: 12, padding: 12, borderRadius: 20, backgroundColor: t.surface, alignItems: 'center' }, shadow]}>
      <Avatar name={initials(user.displayName)} url={assetUrl(user.avatarUrl)} size={48} />
      <View style={{ flex: 1 }}>
        <Txt f="m7" size={14} lines={1}>{user.displayName}</Txt>
        <Txt f="i5" size={12} color={t.text3} lines={1}>@{user.username}{user._count ? ` · ${user._count.posts} recipes` : ''}</Txt>
      </View>
      <Pressable onPress={press} accessibilityRole="button"
        style={{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, backgroundColor: following ? 'transparent' : palette.ember, borderWidth: 1.5, borderColor: following ? t.border : palette.ember }}>
        <Txt f="i6" size={12} color={following ? t.text2 : '#fff'}>{following ? 'Following' : 'Follow'}</Txt>
      </Pressable>
    </View>
  );
}
