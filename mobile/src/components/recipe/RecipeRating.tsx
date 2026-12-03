import { ActivityIndicator, Pressable, View } from 'react-native';
import { errorMessage } from '../../api/client';
import { useRecipeRating } from '../../api/recipeSocial';
import { haptic } from '../../lib/haptics';
import { useTheme } from '../../theme/ThemeProvider';
import { palette } from '../../theme/tokens';
import { Icon, Txt } from '../ui';

const STARS = [1, 2, 3, 4, 5];

export function RecipeRating({ postId, viewerId, average, count }: {
  postId: string;
  viewerId?: string;
  average: number;
  count: number;
}) {
  const t = useTheme();
  const { mine, change } = useRecipeRating(postId, viewerId);
  const rating = mine.data;
  const pending = change.isPending;

  return (
    <View style={{ marginTop: 26, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <Txt f="m8" size={18}>Recipe rating</Txt>
        {count > 0 ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Icon name="star" size={16} color={palette.ember} fill={palette.ember} />
            <Txt f="i6" size={13} color={t.text2}>{average.toFixed(1)} · {count} {count === 1 ? 'rating' : 'ratings'}</Txt>
          </View>
        ) : <Txt size={13} color={t.text3}>No ratings yet</Txt>}
      </View>
      {viewerId && (
        mine.isPending ? <ActivityIndicator color={palette.ember} style={{ alignSelf: 'flex-start' }} /> :
        mine.isError ? (
          <Pressable accessibilityRole="button" onPress={() => mine.refetch()}>
            <Txt f="i6" color={palette.emberDeep}>Couldn’t load your rating. Retry</Txt>
          </Pressable>
        ) : (
          <>
            <Txt size={13} color={t.text2}>{rating ? 'Your rating' : 'Rate this recipe'}</Txt>
            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }}>
              {STARS.map((star) => {
                const selected = star === rating?.rating;
                const fill = star <= (rating?.rating ?? 0) ? palette.ember : undefined;
                return (
                  <Pressable key={star} accessibilityRole="button" accessibilityLabel={`Rate ${star} ${star === 1 ? 'star' : 'stars'}`}
                    accessibilityState={{ selected, disabled: pending }} disabled={pending || selected}
                    onPress={() => { haptic.light(); change.mutate({ rating: star }); }}
                    style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="star" size={27} color={fill ?? t.text3} fill={fill} />
                  </Pressable>
                );
              })}
              {rating && (
                <Pressable accessibilityRole="button" onPress={() => change.mutate({ removeId: rating.id })} disabled={pending} style={{ padding: 10 }}>
                  <Txt f="i6" size={13} color={t.text2}>Remove rating</Txt>
                </Pressable>
              )}
            </View>
            {change.error && <Txt size={13} color={palette.danger}>{errorMessage(change.error)}</Txt>}
          </>
        )
      )}
    </View>
  );
}
