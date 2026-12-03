import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAdminUsers, useDeleteIngredient, useIngredients, useSaveIngredient, useUserAction, type IngredientInput } from '../api/admin';
import { assetUrl, errorMessage } from '../api/client';
import type { AdminUser, Ingredient, Role } from '../api/types';
import { sheetGone } from '../components/Pickers';
import { Avatar, BackHeader, Chip, Field, Icon, Pill, PrimaryButton, Sheet, Txt } from '../components/ui';
import { useConfirm } from '../hooks/useConfirm';
import { useDebounced } from '../hooks/useDebounced';
import { initials } from '../lib/recipe';
import { useAuth } from '../stores/auth';
import { toast } from '../stores/ui';
import { useTheme } from '../theme/ThemeProvider';
import { palette } from '../theme/tokens';

const ROLES: Role[] = ['USER', 'MODERATOR', 'ADMIN'];
const NUM_FIELDS = [
  ['energy', 'Energy (kcal)'], ['protein', 'Protein (g)'], ['carb', 'Carbs (g)'], ['fat', 'Fat (g)'], ['edible_portion', 'Edible portion (%)'],
] as const;
type Form = Record<'food_item' | 'alt_name' | 'category' | 'source' | (typeof NUM_FIELDS)[number][0], string>;

export default function Admin() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const me = useAuth((s) => s.user);
  const [tab, setTab] = useState<'users' | 'ingredients'>('users');
  const [q, setQ] = useState('');
  const search = useDebounced(q.trim());

  if (me?.role !== 'ADMIN') return <Redirect href="/" />;

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top + 12 }}>
      <View style={{ paddingHorizontal: 20, gap: 14 }}>
        <BackHeader title="Admin" right={
          <Pressable onPress={() => router.push('/create')} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999, backgroundColor: palette.ember }}>
            <Icon name="plus" size={15} color="#fff" stroke={2.4} />
            <Txt f="i7" size={12} color="#fff">Recipe</Txt>
          </Pressable>
        } />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip label="Users" active={tab === 'users'} onPress={() => { setTab('users'); setQ(''); }} />
          <Chip label="Ingredients" active={tab === 'ingredients'} onPress={() => { setTab('ingredients'); setQ(''); }} />
        </View>
        <TextInput value={q} onChangeText={setQ} placeholder={tab === 'users' ? 'Search name, username, email' : 'Search ingredients'} placeholderTextColor={t.text3}
          accessibilityLabel="Search" autoCapitalize="none"
          style={{ height: 46, borderRadius: 14, borderWidth: 1, borderColor: t.border, backgroundColor: t.surface, paddingHorizontal: 14, color: t.text, fontFamily: 'Inter_500Medium' }} />
      </View>
      {tab === 'users' ? <Users search={search} meId={me.id} /> : <Ingredients search={search} />}
    </View>
  );
}

function Users({ search, meId }: { search: string; meId: string }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const users = useAdminUsers(search);
  const [open, setOpen] = useState<AdminUser | null>(null);
  return (
    <>
      <FlatList data={users.data?.data ?? []} keyExtractor={(u) => u.id} contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 24, gap: 8 }}
        ListHeaderComponent={users.data ? <Txt size={12} color={t.text3}>{users.data.pagination.total} users</Txt> : undefined}
        ListEmptyComponent={users.isLoading ? <ActivityIndicator color={palette.ember} /> : <Txt color={t.text3}>No users found.</Txt>}
        renderItem={({ item: u }) => (
          <Pressable onPress={() => setOpen(u)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, opacity: u.isBanned ? 0.6 : 1 }}>
            <Avatar name={initials(u.displayName)} url={assetUrl(u.avatarUrl)} size={42} />
            <View style={{ flex: 1 }}>
              <Txt f="i6" size={14} lines={1}>{u.displayName}{u.id === meId ? ' (you)' : ''}</Txt>
              <Txt size={12} color={t.text3} lines={1}>@{u.username} · {u.email}</Txt>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              {u.role !== 'USER' && <Pill label={u.role} bg={t.soft} color={palette.emberDeep} />}
              {u.isBanned && <Pill label="BANNED" bg="rgba(220,38,38,.12)" color="#dc2626" />}
            </View>
          </Pressable>
        )} />
      <UserSheet user={open} self={open?.id === meId} onClose={() => setOpen(null)} />
    </>
  );
}

function UserSheet({ user, self, onClose }: { user: AdminUser | null; self: boolean; onClose: () => void }) {
  const t = useTheme();
  const confirm = useConfirm();
  const action = useUserAction();
  const [reason, setReason] = useState('');

  async function run(label: string, a: Parameters<typeof action.mutateAsync>[0], ask?: Parameters<typeof confirm>[0]) {
    if (ask) {
      onClose();
      await sheetGone();
      if (!(await confirm(ask))) return;
    }
    try {
      await action.mutateAsync(a);
      toast(label);
      setReason('');
      onClose();
    } catch (e) {
      toast(errorMessage(e));
    }
  }

  return (
    <Sheet open={!!user} onClose={onClose} title={user?.displayName}>
      {user && (
        <View style={{ paddingHorizontal: 22, gap: 14 }}>
          <Txt size={13} color={t.text3}>@{user.username} · {user._count.posts} posts · {user._count.comments} comments</Txt>
          {self ? <Txt size={13} color={t.text2}>You can’t change your own role or ban yourself.</Txt> : (
            <>
              <Txt f="m7" size={11} color={t.text3} style={{ letterSpacing: 1.8 }}>ROLE</Txt>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {ROLES.map((r) => (
                  <Chip key={r} label={r[0] + r.slice(1).toLowerCase()} active={user.role === r} onPress={() => r !== user.role && run(`${user.displayName} is now ${r.toLowerCase()}`, { id: user.id, role: r },
                    r === 'ADMIN' ? { title: `Make ${user.displayName} an admin?`, message: 'Admins can manage users, ingredients and all content.', confirmLabel: 'Make admin' } : undefined)} />
                ))}
              </View>
              {user.isBanned ? (
                <>
                  <Txt size={13} color={t.text2}>Banned: {user.banReason}</Txt>
                  <PrimaryButton label="Unban" onPress={() => run('User unbanned', { id: user.id, unban: true })} disabled={action.isPending} />
                </>
              ) : (
                <>
                  <Field label="Ban reason" value={reason} onChangeText={setReason} maxLength={300} placeholder="Spam, harassment…" />
                  <Pressable disabled={!reason.trim() || action.isPending} accessibilityRole="button"
                    onPress={() => run('User banned', { id: user.id, ban: reason.trim() }, { title: `Ban ${user.displayName}?`, message: 'They’ll be signed out and can’t sign back in until unbanned.', confirmLabel: 'Ban', danger: true })}
                    style={{ height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#dc2626', opacity: reason.trim() ? 1 : 0.4 }}>
                    <Txt f="m7" size={15} color="#fff">Ban user</Txt>
                  </Pressable>
                </>
              )}
            </>
          )}
        </View>
      )}
    </Sheet>
  );
}

function Ingredients({ search }: { search: string }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const list = useIngredients(search);
  const [editing, setEditing] = useState<Ingredient | 'new' | null>(null);
  return (
    <>
      <FlatList data={list.data?.data ?? []} keyExtractor={(i) => i.id} contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 24, gap: 8 }}
        ListHeaderComponent={
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Txt size={12} color={t.text3}>{list.data?.pagination.total ?? 0} approved · per 100 g</Txt>
            <Chip label="+ Ingredient" active onPress={() => setEditing('new')} />
          </View>
        }
        ListEmptyComponent={list.isLoading ? <ActivityIndicator color={palette.ember} /> : <Txt color={t.text3}>No ingredients found.</Txt>}
        renderItem={({ item: i }) => (
          <Pressable onPress={() => setEditing(i)} accessibilityRole="button" style={{ padding: 12, borderRadius: 16, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border }}>
            <Txt f="i6" size={14} lines={1}>{i.food_item}</Txt>
            <Txt size={12} color={t.text3}>{Math.round(i.energy)} kcal · P {i.protein} · C {i.carb} · F {i.fat}{i.category ? ` · ${i.category}` : ''}</Txt>
          </Pressable>
        )} />
      <IngredientForm value={editing} onClose={() => setEditing(null)} />
    </>
  );
}

const toForm = (i?: Ingredient): Form => ({
  food_item: i?.food_item ?? '', alt_name: i?.alt_name ?? '', category: i?.category ?? '', source: i?.source ?? 'FNRI FCT',
  energy: String(i?.energy ?? ''), protein: String(i?.protein ?? ''), carb: String(i?.carb ?? ''), fat: String(i?.fat ?? ''), edible_portion: String(i?.edible_portion ?? 100),
});

function IngredientForm({ value, onClose }: { value: Ingredient | 'new' | null; onClose: () => void }) {
  const existing = value && value !== 'new' ? value : undefined;
  return (
    <Sheet open={!!value} onClose={onClose} title={existing ? 'Edit ingredient' : 'New ingredient'}>
      {/* keyed so the form resets per ingredient */}
      {value && <IngredientFields key={existing?.id ?? 'new'} existing={existing} onDone={onClose} />}
    </Sheet>
  );
}

function IngredientFields({ existing, onDone }: { existing?: Ingredient; onDone: () => void }) {
  const t = useTheme();
  const confirm = useConfirm();
  const save = useSaveIngredient();
  const del = useDeleteIngredient();
  const [f, setF] = useState<Form>(() => toForm(existing));
  const set = (k: keyof Form) => (v: string) => setF((x) => ({ ...x, [k]: v }));

  async function submit() {
    const nums = Object.fromEntries(NUM_FIELDS.map(([k]) => [k, Number(f[k])]));
    if (!f.food_item.trim()) return toast('Name is required');
    if (NUM_FIELDS.some(([k]) => f[k] === '' || !(nums[k] >= 0)) || nums.edible_portion > 100) return toast('Enter valid numbers (edible portion 0–100)');
    const body = { ...nums, food_item: f.food_item.trim(), alt_name: f.alt_name.trim() || null, category: f.category.trim() || null, source: f.source.trim() || null } as IngredientInput;
    try {
      await save.mutateAsync({ ...body, id: existing?.id });
      toast(existing ? 'Ingredient updated' : 'Ingredient added');
      onDone();
    } catch (e) {
      toast(errorMessage(e));
    }
  }

  async function remove() {
    onDone();
    await sheetGone();
    if (!(await confirm({ title: `Delete ${existing!.food_item}?`, message: 'Recipes already published keep their nutrition values.', confirmLabel: 'Delete', danger: true }))) return;
    try {
      await del.mutateAsync(existing!.id);
      toast('Ingredient deleted');
    } catch (e) {
      toast(errorMessage(e));
    }
  }

  return (
    <ScrollView style={{ maxHeight: 520 }} contentContainerStyle={{ paddingHorizontal: 22, gap: 12, paddingBottom: 8 }} keyboardShouldPersistTaps="handled">
      <Field label="Name" value={f.food_item} onChangeText={set('food_item')} maxLength={255} placeholder="Rice, white, cooked" />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}><Field label="Alt name" value={f.alt_name} onChangeText={set('alt_name')} maxLength={255} placeholder="kanin" /></View>
        <View style={{ flex: 1 }}><Field label="Category" value={f.category} onChangeText={set('category')} maxLength={50} placeholder="grains" autoCapitalize="none" /></View>
      </View>
      <Txt size={12} color={t.text3}>Values per 100 g edible portion.</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {NUM_FIELDS.map(([k, label]) => (
          <View key={k} style={{ width: '48%' }}><Field label={label} value={f[k]} onChangeText={set(k)} keyboardType="decimal-pad" maxLength={7} /></View>
        ))}
      </View>
      <Field label="Source" value={f.source} onChangeText={set('source')} maxLength={255} />
      <PrimaryButton label={save.isPending ? 'Saving…' : 'Save'} onPress={submit} disabled={save.isPending} />
      {existing && (
        <Pressable onPress={remove} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 12 }}>
          <Icon name="trash" size={16} color="#dc2626" />
          <Txt f="i6" size={13} color="#dc2626">Delete ingredient</Txt>
        </Pressable>
      )}
    </ScrollView>
  );
}
