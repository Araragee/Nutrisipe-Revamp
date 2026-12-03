import { useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { assetUrl, errorMessage } from '../../api/client';
import { useRecipeCommentMutation, useRecipeComments, type RecipeComment } from '../../api/recipeSocial';
import { useConfirm } from '../../hooks/useConfirm';
import { fmt } from '../../lib/date';
import { initials } from '../../lib/recipe';
import { toast } from '../../stores/ui';
import { useTheme } from '../../theme/ThemeProvider';
import { palette, type } from '../../theme/tokens';
import { Avatar, Icon, PrimaryButton, Txt } from '../ui';

type ThreadProps = {
  postId: string;
  viewerId?: string;
  onOptions: (comment: RecipeComment) => void;
};

function CommentAction({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ paddingVertical: 8, paddingRight: 14 }}>
      <Txt f="i6" size={13} color={palette.emberDeep}>{label}</Txt>
    </Pressable>
  );
}

function CommentComposer({ postId, parentId, edit, onCancel, onDone }: {
  postId: string;
  parentId?: string;
  edit?: RecipeComment;
  onCancel?: () => void;
  onDone?: () => void;
}) {
  const t = useTheme();
  const change = useRecipeCommentMutation(postId);
  const [draft, setDraft] = useState(edit?.content ?? '');
  const content = draft.trim();
  const label = edit ? 'Edit comment' : parentId ? 'Write a reply' : 'Add a comment';

  const send = () => {
    if (!content || change.isPending) return;
    Keyboard.dismiss();
    change.mutate(edit ? { action: 'edit', id: edit.id, content } : { action: 'create', parentId, content }, {
      onSuccess: () => { setDraft(''); onDone?.(); },
    });
  };

  return (
    <View style={{ gap: 8 }}>
      <TextInput accessibilityLabel={label} placeholder={label + '…'} placeholderTextColor={t.text3}
        value={draft} onChangeText={setDraft} multiline maxLength={1000} editable={!change.isPending}
        autoFocus={!!onCancel} textAlignVertical="top"
        style={[type.bodySm, { minHeight: 72, maxHeight: 144, color: t.text, backgroundColor: t.surface, borderColor: t.border, borderWidth: 1, borderRadius: 14, padding: 12 }]} />
      {change.error && <Txt size={13} color={palette.danger}>{errorMessage(change.error)}</Txt>}
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center' }}>
        {onCancel && !change.isPending && <CommentAction label="Cancel" onPress={onCancel} />}
        <PrimaryButton label={edit ? 'Save edit' : parentId ? 'Post reply' : 'Post comment'} onPress={send}
          disabled={!content || change.isPending} height={44} style={{ minWidth: 128 }} />
      </View>
    </View>
  );
}

function CommentRow({ comment, depth, ...thread }: ThreadProps & { comment: RecipeComment; depth: number }) {
  const t = useTheme();
  const confirm = useConfirm();
  const change = useRecipeCommentMutation(thread.postId);
  const [expanded, setExpanded] = useState(false);
  const [composer, setComposer] = useState<'edit' | 'reply'>();
  const own = thread.viewerId === comment.userId;
  const name = comment.user.displayName;
  const photo = assetUrl(comment.imageUrl);
  const count = comment._count?.replies ?? 0;
  const openMenu = thread.viewerId && !own ? () => {
    Keyboard.dismiss();
    thread.onOptions(comment);
  } : undefined;

  const remove = async () => {
    Keyboard.dismiss();
    if (!(await confirm({ title: 'Delete comment?', message: 'This also removes its replies.', confirmLabel: 'Delete', danger: true }))) return;
    change.mutate({ action: 'delete', id: comment.id }, { onError: (error) => toast(errorMessage(error)) });
  };

  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Avatar name={initials(name)} url={assetUrl(comment.user.avatarUrl)} size={32} />
        <View style={{ flex: 1, gap: 6, minWidth: 0 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Txt f="m7" size={13} lines={1} style={{ flexShrink: 1 }}>{name}</Txt>
            <Txt size={11} color={t.text3}>{fmt(new Date(comment.createdAt), { month: 'short', day: 'numeric' })}</Txt>
            {openMenu && (
              <Pressable accessibilityRole="button" accessibilityLabel={`Options for ${name}’s comment`}
                onPress={openMenu} hitSlop={8} style={{ marginLeft: 'auto', paddingHorizontal: 6, paddingVertical: 3 }}>
                <Icon name="ellipsis" size={20} color={t.text2} />
              </Pressable>
            )}
          </View>
          <Pressable accessible={false} onLongPress={openMenu} style={{ gap: 6 }}>
            {(photo || comment.type === 'cooked') && <Txt f="i7" size={12} color={palette.emberDeep}>I made this</Txt>}
            {composer !== 'edit' && <Txt color={t.text2} style={{ lineHeight: 20 }}>{comment.content}</Txt>}
            {photo && (
              <Image source={photo} accessibilityLabel={`Dish made by ${name}`} accessible
                contentFit="contain" style={{ width: '100%', maxWidth: 360, aspectRatio: 4 / 3, borderRadius: 14, backgroundColor: t.bg2 }} />
            )}
          </Pressable>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {thread.viewerId && <CommentAction label="Reply" onPress={() => setComposer('reply')} />}
            {(count > 0 || expanded) && (
              <CommentAction label={expanded ? 'Hide replies' : `${count} ${count === 1 ? 'reply' : 'replies'}`} onPress={() => setExpanded(!expanded)} />
            )}
            {own && <CommentAction label="Edit" onPress={() => setComposer('edit')} />}
            {own && !change.isPending && <CommentAction label="Delete" onPress={remove} />}
          </View>
        </View>
      </View>
      {composer && (
        <CommentComposer key={composer} postId={thread.postId}
          parentId={composer === 'reply' ? comment.id : undefined} edit={composer === 'edit' ? comment : undefined}
          onCancel={() => setComposer(undefined)} onDone={() => {
            if (composer === 'reply') setExpanded(true);
            setComposer(undefined);
          }} />
      )}
      {expanded && (
        <View style={{ marginLeft: depth < 2 ? 14 : 0, paddingTop: 4 }}>
          <CommentThread {...thread} parentId={comment.id} depth={depth + 1} />
        </View>
      )}
    </View>
  );
}

function CommentThread({ parentId, depth, ...thread }: ThreadProps & { parentId?: string; depth: number }) {
  const t = useTheme();
  const query = useRecipeComments(thread.postId, parentId, thread.viewerId);
  const comments = query.data?.pages.flatMap((page) => page.data) ?? [];

  if (query.isPending) return <ActivityIndicator color={palette.ember} style={{ alignSelf: 'flex-start' }} />;
  if (query.isError && !query.data) {
    return (
      <View>
        <Txt color={t.text2}>Couldn’t load {parentId ? 'replies' : 'comments'}.</Txt>
        <CommentAction label="Retry" onPress={() => { void query.refetch(); }} />
      </View>
    );
  }
  if (!comments.length) return <Txt color={t.text2}>{parentId ? 'No replies yet.' : 'No comments yet. Start the conversation.'}</Txt>;

  return (
    <View style={{ gap: 12 }}>
      {comments.map((comment) => <CommentRow key={comment.id} {...thread} comment={comment} depth={depth} />)}
      {query.isFetchingNextPage ? <ActivityIndicator color={palette.ember} style={{ alignSelf: 'flex-start' }} /> :
        query.hasNextPage && <CommentAction label={query.isFetchNextPageError ? 'Retry loading more' : `Load more ${parentId ? 'replies' : 'comments'}`}
          onPress={() => { void query.fetchNextPage(); }} />}
    </View>
  );
}

export function RecipeComments(props: ThreadProps) {
  return (
    <View style={{ marginTop: 26, gap: 14 }}>
      <Txt f="m8" size={18}>Comments</Txt>
      {props.viewerId && <CommentComposer postId={props.postId} />}
      <CommentThread {...props} depth={0} />
    </View>
  );
}
