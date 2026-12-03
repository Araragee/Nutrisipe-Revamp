import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCreateRecipe, useIngredients } from '../api/admin';
import { errorMessage } from '../api/client';
import { pickPhoto, uploadImage, type Picked } from '../api/media';
import type { Ingredient } from '../api/types';
import { Chip, Field, Icon, PrimaryButton, Sheet, Txt } from '../components/ui';
import { useConfirm } from '../hooks/useConfirm';
import { useDebounced } from '../hooks/useDebounced';
import { computeNutrition } from '../lib/nutrition';
import { useAuth } from '../stores/auth';
import { toast } from '../stores/ui';
import { useTheme } from '../theme/ThemeProvider';
import { palette } from '../theme/tokens';

type Row = { key: number; name: string; qty: string; ing?: Ingredient };
type Macros = { calories: string; protein: string; carbs: string; fat: string };

const MACRO_FIELDS: { key: keyof Macros; label: string }[] = [
  { key: 'calories', label: 'Calories (kcal)' },
  { key: 'protein', label: 'Protein (g)' },
  { key: 'carbs', label: 'Carbs (g)' },
  { key: 'fat', label: 'Fat (g)' },
];
let nextKey = 1;

export default function CreateRecipe() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const user = useAuth((s) => s.user);
  const confirm = useConfirm();
  const create = useCreateRecipe();
  const [photo, setPhoto] = useState<Picked | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [servings, setServings] = useState('2');
  const [time, setTime] = useState('');
  const [tag, setTag] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [steps, setSteps] = useState<string[]>(['']);
  const [mode, setMode] = useState<'auto' | 'custom'>('auto');
  const [custom, setCustom] = useState<Macros>({ calories: '', protein: '', carbs: '', fat: '' });
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);

  const servingsN = Math.max(1, parseInt(servings) || 1);
  const weighed = rows.filter((r) => r.ing && parseFloat(r.qty) > 0);
  const auto = computeNutrition(weighed.map((r) => ({ grams: parseFloat(r.qty), ing: r.ing! })), servingsN);
  const allMatched = rows.length > 0 && weighed.length === rows.length;

  if (!user) return <Redirect href="/" />;

  const patch = (key: number, p: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...p } : r)));

  async function choose() {
    try {
      const p = await pickPhoto([4, 5]);
      if (p) setPhoto(p);
    } catch (e) {
      toast(errorMessage(e));
    }
  }

  async function leave() {
    const dirty = !!(photo || title.trim() || rows.length || steps.some((s) => s.trim()));
    if (dirty && !(await confirm({ title: 'Discard this recipe?', message: 'What you’ve entered so far will be lost.', confirmLabel: 'Discard', cancelLabel: 'Keep editing', danger: true }))) return;
    router.back();
  }

  async function submit() {
    const ingredients = rows.filter((r) => r.name.trim() && r.qty.trim());
    const instructions = steps.map((s) => s.trim()).filter(Boolean);
    const minutes = time ? parseInt(time) : undefined;
    if (!photo) return toast('Add a photo');
    if (!title.trim()) return toast('Add a title');
    if (!ingredients.length) return toast('Add at least one ingredient with a quantity');
    if (!instructions.length) return toast('Add at least one step');
    if (mode === 'custom' && MACRO_FIELDS.some((f) => custom[f.key] === '' || isNaN(Number(custom[f.key])))) return toast('Fill in all four nutrition values');

    setBusy(true);
    try {
      const imageUrl = await uploadImage(photo.upload);
      const post = await create.mutateAsync({
        title: title.trim(),
        description: description.trim() || undefined,
        imageUrl,
        tags: tag.trim() ? [tag.trim().toLowerCase()] : [],
        recipe: {
          servings: servingsN,
          totalTime: minutes && minutes > 0 ? minutes : undefined,
          ingredients: ingredients.map((r) => (r.ing ? { name: r.name, quantity: r.qty, unit: 'g', ingredientId: r.ing.id } : { name: r.name.trim(), quantity: r.qty.trim() })),
          instructions: instructions.map((text, i) => ({ step: i + 1, text })),
          nutritionMode: mode,
          // ponytail: in auto mode the server recomputes from the DB and ignores what we send.
          nutrition: mode === 'custom'
            ? { calories: Number(custom.calories), protein: Number(custom.protein), carbs: Number(custom.carbs), fat: Number(custom.fat) }
            : auto,
        },
      });
      toast('Recipe published');
      router.replace(`/recipe/${post.id}`);
    } catch (e) {
      toast(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const section = (label: string) => <Txt f="m7" size={16} style={{ marginTop: 6 }}>{label}</Txt>;
  const input = { minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: t.border, backgroundColor: t.surface, paddingHorizontal: 12, color: t.text, fontFamily: 'Inter_500Medium', fontSize: 14 } as const;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32, gap: 16 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable onPress={leave} accessibilityRole="button" accessibilityLabel="Close" hitSlop={8}><Icon name="x" color={t.text} /></Pressable>
          <Txt f="m8" size={24} style={{ flex: 1 }}>New recipe</Txt>
          {busy && <ActivityIndicator color={palette.ember} />}
        </View>

        <Pressable onPress={choose} accessibilityRole="button" accessibilityLabel={photo ? 'Change photo' : 'Add photo'}
          style={{ aspectRatio: 4 / 5, maxHeight: 360, borderRadius: 24, overflow: 'hidden', backgroundColor: t.bg2, borderWidth: 1, borderColor: t.border, borderStyle: photo ? 'solid' : 'dashed', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          {photo ? <Image source={photo.uri} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} contentFit="cover" /> : (
            <>
              <Icon name="photo" size={30} color={t.text3} />
              <Txt f="i6" size={13} color={t.text3}>Add a photo</Txt>
            </>
          )}
        </Pressable>

        <Field label="Title" value={title} onChangeText={setTitle} maxLength={255} placeholder="Chicken adobo" />
        <Field label="Description" value={description} onChangeText={setDescription} maxLength={5000} multiline placeholder="What makes it good?" style={{ minHeight: 84, textAlignVertical: 'top' }} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}><Field label="Servings" value={servings} onChangeText={setServings} keyboardType="number-pad" maxLength={3} /></View>
          <View style={{ flex: 1 }}><Field label="Minutes" value={time} onChangeText={setTime} keyboardType="number-pad" maxLength={4} placeholder="30" /></View>
          <View style={{ flex: 1 }}><Field label="Tag" value={tag} onChangeText={setTag} maxLength={30} placeholder="filipino" autoCapitalize="none" /></View>
        </View>

        {section('Ingredients')}
        {rows.map((r) => (
          <View key={r.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {r.ing ? (
              <View style={[input, { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
                <Icon name="check" size={14} color={palette.ember} />
                <Txt f="i6" size={14} lines={1} style={{ flex: 1 }}>{r.name}</Txt>
              </View>
            ) : (
              <TextInput value={r.name} onChangeText={(name) => patch(r.key, { name })} placeholder="Ingredient" placeholderTextColor={t.text3} accessibilityLabel="Ingredient name" style={[input, { flex: 1 }]} />
            )}
            <TextInput value={r.qty} onChangeText={(qty) => patch(r.key, { qty })} placeholder={r.ing ? 'grams' : '1 tbsp'} placeholderTextColor={t.text3}
              keyboardType={r.ing ? 'decimal-pad' : 'default'} accessibilityLabel={r.ing ? `${r.name} grams` : 'Quantity'} style={[input, { width: r.ing ? 80 : 96 }]} />
            {r.ing && <Txt size={12} color={t.text3}>g</Txt>}
            <Pressable onPress={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} accessibilityLabel="Remove ingredient" hitSlop={8}><Icon name="minus" size={18} color={t.text3} /></Pressable>
          </View>
        ))}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip label="+ From our database" active onPress={() => setPicking(true)} />
          <Chip label="+ Custom" active={false} onPress={() => setRows((rs) => [...rs, { key: nextKey++, name: '', qty: '' }])} />
        </View>

        {section('Method')}
        {steps.map((s, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
            <Txt f="m8" size={15} color={palette.ember} style={{ width: 22, marginTop: 12 }}>{i + 1}</Txt>
            <TextInput value={s} onChangeText={(v) => setSteps((ss) => ss.map((x, j) => (j === i ? v : x)))} multiline placeholder="Describe this step" placeholderTextColor={t.text3}
              accessibilityLabel={`Step ${i + 1}`} style={[input, { flex: 1, paddingVertical: 12, textAlignVertical: 'top' }]} />
            {steps.length > 1 && <Pressable onPress={() => setSteps((ss) => ss.filter((_, j) => j !== i))} accessibilityLabel={`Remove step ${i + 1}`} hitSlop={8} style={{ marginTop: 12 }}><Icon name="minus" size={18} color={t.text3} /></Pressable>}
          </View>
        ))}
        <View style={{ flexDirection: 'row' }}><Chip label="+ Step" active={false} onPress={() => setSteps((ss) => [...ss, ''])} /></View>

        {section('Nutrition per serving')}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip label="Auto-calculate" active={mode === 'auto'} onPress={() => setMode('auto')} />
          <Chip label="Enter my own" active={mode === 'custom'} onPress={() => setMode('custom')} />
        </View>
        {mode === 'auto' ? (
          <View style={{ borderRadius: 18, borderWidth: 1, borderColor: t.border, backgroundColor: t.surface, padding: 14, gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              {MACRO_FIELDS.map((f) => (
                <View key={f.key} style={{ alignItems: 'center', flex: 1 }}>
                  <Txt f="m8" size={18}>{auto[f.key]}</Txt>
                  <Txt size={11} color={t.text3}>{f.label.replace(/ \(.*/, '')}</Txt>
                </View>
              ))}
            </View>
            <Txt size={12} color={allMatched ? palette.ember : t.text3} style={{ lineHeight: 17 }}>
              {allMatched
                ? '✓ Every ingredient comes from our nutritionist-approved database. This recipe will show verified nutrition.'
                : `Calculated from ${weighed.length} of ${rows.length} ingredient${rows.length === 1 ? '' : 's'}. Custom ingredients aren’t counted, so the facts won’t be marked verified.`}
            </Txt>
          </View>
        ) : (
          <>
            <View style={{ borderRadius: 14, padding: 12, backgroundColor: t.soft, flexDirection: 'row', gap: 10 }}>
              <Icon name="shield" size={18} color={palette.emberDeep} />
              <Txt size={12} color={t.text2} style={{ flex: 1, lineHeight: 17 }}>
                Our ingredient nutrition facts are approved by a registered nutritionist. Values you enter yourself aren’t reviewed and will be labelled “entered by author”.
              </Txt>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {MACRO_FIELDS.map((f) => (
                <View key={f.key} style={{ width: '48%' }}>
                  <Field label={f.label} value={custom[f.key]} onChangeText={(v) => setCustom((c) => ({ ...c, [f.key]: v }))} keyboardType="decimal-pad" maxLength={6} />
                </View>
              ))}
            </View>
          </>
        )}

        <PrimaryButton label={busy ? 'Publishing…' : 'Publish recipe'} onPress={submit} disabled={busy} style={{ marginTop: 8 }} />
      </ScrollView>

      <IngredientSheet open={picking} onClose={() => setPicking(false)} onPick={(ing) => {
        setRows((rs) => [...rs, { key: nextKey++, name: ing.food_item, qty: '', ing }]);
        setPicking(false);
      }} />
    </KeyboardAvoidingView>
  );
}

function IngredientSheet({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (i: Ingredient) => void }) {
  const t = useTheme();
  const [q, setQ] = useState('');
  const list = useIngredients(useDebounced(q.trim()));
  return (
    <Sheet open={open} onClose={onClose} title="Approved ingredients">
      <View style={{ paddingHorizontal: 22, gap: 10, maxHeight: 460 }}>
        <TextInput value={q} onChangeText={setQ} placeholder="Search rice, chicken, kangkong…" placeholderTextColor={t.text3} autoFocus accessibilityLabel="Search ingredients"
          style={{ height: 46, borderRadius: 12, borderWidth: 1, borderColor: t.border, backgroundColor: t.bg2, paddingHorizontal: 12, color: t.text, fontFamily: 'Inter_500Medium' }} />
        {list.isLoading ? <ActivityIndicator color={palette.ember} style={{ margin: 20 }} /> : (
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 8 }}>
            {(list.data?.data ?? []).map((i) => (
              <Pressable key={i.id} onPress={() => onPick(i)} accessibilityRole="button" style={{ paddingVertical: 11, borderBottomWidth: 1, borderColor: t.border }}>
                <Txt f="i6" size={14} lines={1}>{i.food_item}</Txt>
                <Txt size={11} color={t.text3}>{Math.round(i.energy)} kcal · P {i.protein} · C {i.carb} · F {i.fat} per 100 g</Txt>
              </Pressable>
            ))}
            {list.data?.data.length === 0 && <Txt size={13} color={t.text3} style={{ padding: 12 }}>No match. Add it as a custom ingredient instead.</Txt>}
          </ScrollView>
        )}
      </View>
    </Sheet>
  );
}
