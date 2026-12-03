<script setup lang="ts">
import BaseIcons from '@/components/base/BaseIcons.vue'
import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { postsApi } from '@/http/endpoints/posts'
import { PostCategory } from '@/types/enums'
import { useUiStore } from '@/stores/ui'
import { useFeedStore } from '@/stores/feed'
import ImageUpload from '@/components/common/ImageUpload.vue'
import IngredientAutocomplete from '@/components/recipe/IngredientAutocomplete.vue'
import NutritionFactsLabel from '@/components/recipe/NutritionFactsLabel.vue'
import { useNutritionCalc, type NutritionRow } from '@/composables/useNutritionCalc'
import type { Ingredient } from '@/types/Ingredient'
import BaseModal from '@/components/base/BaseModal.vue'
import { useConfirm } from '@/composables/useConfirm'

interface IngredientRow {
  name: string
  quantity: number | ''
  ingredient: Ingredient | null
}

const router = useRouter()
const uiStore = useUiStore()
const { confirm } = useConfirm()
const step = ref(0)
const isSubmitting = ref(false)

const STEPS = ["Photo & Info", "Ingredients", "Method", "Nutrition"]

const form = ref({
  title: '',
  description: '',
  photo: '',
  time: '',
  servings: '',
  tag: '',
  ingredients: [{ name: '', quantity: '', ingredient: null }] as IngredientRow[],
  steps: [{ text: '' }],
  cals: '',
  protein: '',
  carbs: '',
  fat: '',
  isPublic: true
})

const addIngredient = () => form.value.ingredients.push({ name: '', quantity: '', ingredient: null })
const removeIngredient = (i: number) => form.value.ingredients.splice(i, 1)

const onSelectIngredient = (i: number, ing: Ingredient) => {
  form.value.ingredients[i].ingredient = ing
}
const onClearIngredient = (i: number) => {
  form.value.ingredients[i].ingredient = null
}

const nutritionRows = computed<NutritionRow[]>(() =>
  form.value.ingredients.map(r => ({
    ingredient: r.ingredient,
    amount: String(r.quantity),
    isCustom: !r.ingredient,
  })),
)
const yieldAmount = computed(() => form.value.servings || '1')
const { perServing, hasData } = useNutritionCalc(nutritionRows, yieldAmount)

watch(perServing, p => {
  form.value.cals = p.energy ? p.energy.toFixed(0) : ''
  form.value.protein = p.protein ? p.protein.toFixed(1) : ''
  form.value.carbs = p.carb ? p.carb.toFixed(1) : ''
  form.value.fat = p.fat ? p.fat.toFixed(1) : ''
}, { deep: true })

const addStep = () => form.value.steps.push({ text: '' })
const removeStep = (i: number) => form.value.steps.splice(i, 1)

async function handleSubmit() {
  if (!form.value.title || !form.value.photo) {
    uiStore.showToast('Title and photo are required', 'error')
    step.value = 0
    return
  }

  const totalTime = form.value.time === '' ? undefined : Number(form.value.time)
  if (totalTime !== undefined && (!Number.isInteger(totalTime) || totalTime < 0 || totalTime > 2147483647)) {
    uiStore.showToast('Enter the total time in whole minutes', 'error')
    step.value = 0
    return
  }

  isSubmitting.value = true
  try {
    const postData = {
      title: form.value.title,
      description: form.value.description,
      imageUrl: form.value.photo,
      category: PostCategory.Recipe,
      tags: form.value.tag ? [form.value.tag.toLowerCase()] : [],
      isPublic: form.value.isPublic,
      recipe: {
        servings: parseInt(form.value.servings) || undefined,
        totalTime,
        ingredients: form.value.ingredients
          .filter(i => i.name.trim() && i.quantity !== '')
          .map(i => ({ name: i.name.trim(), quantity: String(i.quantity), unit: 'g' })),
        instructions: form.value.steps.filter(s => s.text).map((s, idx) => ({ step: idx + 1, text: s.text })),
        nutrition: {
          calories: parseInt(form.value.cals) || 0,
          protein: parseInt(form.value.protein) || 0,
          carbs: parseInt(form.value.carbs) || 0,
          fat: parseInt(form.value.fat) || 0
        }
      }
    }

    const response = await postsApi.create(postData)
    const feedStore = useFeedStore()
    if (response.data?.data) {
      feedStore.addPost(response.data.data)
    }
    step.value = 4
  } catch (error) {
    uiStore.showToast('Failed to create recipe', 'error')
  } finally {
    isSubmitting.value = false
  }
}

function handleClose() {
  uiStore.closeCreateModal()
}

// Esc / backdrop / ✕ all land here; don't silently drop a half-written recipe
async function requestClose() {
  const isDirty = step.value > 0 || !!form.value.title.trim() || !!form.value.photo
  if (step.value < 4 && isDirty) {
    const discard = await confirm({ title: 'Discard this recipe?', message: 'What you’ve entered so far will be lost.', confirmLabel: 'Discard', cancelLabel: 'Keep editing', danger: true })
    if (!discard) return
  }
  handleClose()
}
</script>

<template>
  <BaseModal :show="true" size="lg" bare @close="requestClose">
    <div class="create-modal relative flex max-h-[92dvh] w-full flex-col bg-background sm:max-h-[95vh]">
      <button @click="requestClose" aria-label="Close" class="absolute top-5 right-5 z-10 w-9 h-9 rounded-full bg-background-secondary border-1.5 border-border flex items-center justify-center text-text-muted hover:border-orange hover:text-orange transition-all"><BaseIcons name="x-mark" size="sm" /></button>

      <header class="p-5 pr-16 md:pr-20 border-b border-border flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 shrink-0">
        <div class="flex gap-1.5 flex-1 w-full">
          <div
            v-for="(s, i) in STEPS"
            :key="i"
            class="h-1.5 flex-1 rounded-full bg-background-secondary overflow-hidden"
          >
            <div
              class="h-full bg-orange transition-all duration-500"
              :style="{ width: step > i ? '100%' : step === i ? '100%' : '0%' }"
            ></div>
          </div>
        </div>
        <span class="text-[11px] sm:text-[12px] font-bold text-text-dim shrink-0">Step {{ Math.min(step + 1, 4) }} of 4 — <span class="hidden sm:inline">{{ STEPS[Math.min(step, 3)] }}</span></span>
      </header>

      <div class="flex-1 overflow-y-auto p-8 flex flex-col">

        <div v-if="step === 4" class="flex-1 flex flex-col items-center justify-center py-12 text-center animate-revamp">
          <div class="w-20 h-20 rounded-full bg-orange flex items-center justify-center text-white mb-6 animate-popIn"><BaseIcons name="check" size="xl" /></div>
          <h2 class="font-montserrat font-extrabold text-3xl mb-2">Recipe shared!</h2>
          <p class="text-text-muted text-sm max-w-xs mx-auto mb-8">
            <strong class="text-text">{{ form.title }}</strong> is now live. The community can't wait to try it!
          </p>
          <button @click="handleClose" class="btn-primary px-10">Back to feed</button>
        </div>

        <div v-else>
          <h2 class="font-montserrat font-extrabold text-2xl mb-1.5">{{ STEPS[step] }}</h2>
          <p class="text-text-dim text-sm mb-8">
            {{ step === 0 ? 'Add a photo and basic info about your dish.' :
               step === 1 ? 'List everything needed for this recipe.' :
               step === 2 ? 'Break it down into clear, simple steps.' :
               'Enter macros per serving for the community.' }}
          </p>

          <div v-if="step === 0" class="space-y-6">
            <ImageUpload v-model="form.photo" :max-size="10" />

            <div class="space-y-4">
              <div>
                <label class="text-[11px] font-bold text-text-dim uppercase tracking-wider mb-2 block">Recipe name</label>
                <input v-model="form.title" class="w-full bg-background-secondary border-1.5 border-border rounded-xl p-4 text-[15px] outline-none focus:border-orange" placeholder="e.g. Golden Turmeric Buddha Bowl" />
              </div>
              <div>
                <label class="text-[11px] font-bold text-text-dim uppercase tracking-wider mb-2 block">Description</label>
                <textarea v-model="form.description" rows="3" class="w-full bg-background-secondary border-1.5 border-border rounded-xl p-4 text-[15px] outline-none focus:border-orange" placeholder="What makes this dish special?"></textarea>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label class="text-[11px] font-bold text-text-dim uppercase tracking-wider mb-2 block">Total time (min)</label>
                  <input v-model="form.time" type="number" min="0" class="w-full bg-background-secondary border-1.5 border-border rounded-xl p-4 text-[15px] outline-none focus:border-orange" placeholder="e.g. 25" />
                </div>
                <div>
                  <label class="text-[11px] font-bold text-text-dim uppercase tracking-wider mb-2 block">Servings</label>
                  <input v-model="form.servings" type="number" class="w-full bg-background-secondary border-1.5 border-border rounded-xl p-4 text-[15px] outline-none focus:border-orange" placeholder="e.g. 2" />
                </div>
              </div>
            </div>
          </div>

          <div v-if="step === 1" class="animate-revamp">
            <div class="space-y-4 mb-8">
               <div v-for="(ing, i) in form.ingredients" :key="i" class="flex gap-3">
                  <IngredientAutocomplete
                    v-model="ing.name"
                    :placeholder="`Ingredient ${i+1}`"
                    class="flex-1"
                    @select-ingredient="onSelectIngredient(i, $event)"
                    @clear-ingredient="onClearIngredient(i)"
                  />
                  <input v-model="ing.quantity" type="number" min="0" class="w-32 bg-background-secondary border border-border rounded-xl p-4 text-sm outline-none focus:border-orange font-bold" placeholder="Grams" />
                  <button @click="removeIngredient(i)" class="w-13 h-13 shrink-0 border border-border rounded-full flex items-center justify-center text-text-dim hover:text-red-500">✕</button>
               </div>
            </div>
            <button @click="addIngredient" class="w-full py-3.5 border-1.5 border-dashed border-border rounded-xl text-text-dim font-bold text-xs hover:border-orange hover:text-orange">+ Add ingredient</button>
          </div>

          <div v-if="step === 2" class="space-y-4">
            <div v-for="(s, i) in form.steps" :key="i" class="flex gap-4">
              <div class="w-9 h-9 rounded-full bg-orange text-white font-montserrat font-extrabold text-sm flex items-center justify-center shrink-0 mt-1">{{ i + 1 }}</div>
              <textarea v-model="s.text" rows="2" class="flex-1 bg-background-secondary border-1.5 border-border rounded-xl p-3.5 text-sm outline-none focus:border-orange" :placeholder="`Describe step ${i+1}...`"></textarea>
              <button @click="removeStep(i)" class="w-10 h-10 shrink-0 border-1.5 border-border rounded-full flex items-center justify-center text-text-dim hover:border-red-500 hover:text-red-500 transition-all">✕</button>
            </div>
            <button @click="addStep" class="w-full py-3.5 border-1.5 border-dashed border-border rounded-xl text-text-dim font-bold text-xs hover:border-orange hover:text-orange">+ Add step</button>
          </div>

          <div v-if="step === 3" class="space-y-6">
            <div v-if="!hasData" class="p-6 bg-background-secondary border-1.5 border-dashed border-border rounded-2xl text-center">
              <p class="text-sm text-text-dim">
                Pick ingredients from suggestions and enter grams in step 2 to auto-calculate nutrition.
              </p>
            </div>

            <NutritionFactsLabel
              v-else
              :data="perServing"
              :yield-amount="form.servings || '1'"
            />

            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div v-for="n in [
                {v: perServing.energy, l: 'Calories', u: 'kcal', d: 0, i: 'fire'},
                {v: perServing.protein, l: 'Protein', u: 'g', d: 1, i: 'bolt'},
                {v: perServing.carb, l: 'Carbs', u: 'g', d: 1, i: 'circle-stack'},
                {v: perServing.fat, l: 'Fat', u: 'g', d: 1, i: 'beaker'},
              ]" :key="n.l" class="p-3 bg-background-secondary border-1.5 border-border rounded-xl text-center">
                <BaseIcons :name="n.i" size="md" class="mx-auto text-text-dim" />
                <div class="font-montserrat font-extrabold text-lg text-text">{{ n.v.toFixed(n.d) }}</div>
                <div class="text-[10px] font-bold text-text-dim uppercase tracking-wider">{{ n.l }} ({{ n.u }})</div>
              </div>
            </div>
            
            <div class="pt-2">
              <label class="text-[11px] font-bold text-text-dim uppercase tracking-wider mb-3 block">Visibility Settings</label>
              <div 
                @click="form.isPublic = !form.isPublic"
                class="group flex items-center gap-4 p-4 rounded-2xl border-1.5 cursor-pointer transition-all duration-200"
                :class="form.isPublic ? 'bg-orange/5 border-orange/30 hover:border-orange' : 'bg-background-secondary border-border hover:border-text-dim'"
              >
                <div class="w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors shadow-sm"
                  :class="form.isPublic ? 'bg-orange text-white' : 'bg-background border-1.5 border-border text-text-dim'">
                  <BaseIcons :name="form.isPublic ? 'globe-alt' : 'lock-closed'" size="sm" />
                </div>
                
                <div class="flex-1">
                  <div class="font-bold text-[15px] mb-0.5" :class="form.isPublic ? 'text-orange-deep dark:text-orange' : 'text-text'">
                    {{ form.isPublic ? 'Public Recipe' : 'Private Recipe' }}
                  </div>
                  <div class="text-xs text-text-muted">
                    {{ form.isPublic ? 'Anyone can discover, view, and save this recipe.' : 'Only visible to you on your profile.' }}
                  </div>
                </div>

                <div class="relative inline-block w-12 h-7 align-middle select-none shrink-0 pointer-events-none">
                  <div class="block overflow-hidden h-7 rounded-full transition-colors duration-200"
                       :class="form.isPublic ? 'bg-orange' : 'bg-border dark:bg-background-secondary'"></div>
                  <div class="absolute top-1 left-1 bg-white w-5 h-5 rounded-full transition-transform duration-200 shadow-sm"
                       :class="form.isPublic ? 'translate-x-5' : 'translate-x-0'"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer v-if="step < 4" class="p-6 px-8 border-t border-border flex gap-4">
        <button v-if="step > 0" @click="step--" class="px-8 py-3.5 rounded-xl border-1.5 border-border font-bold text-sm text-text-muted hover:bg-background-secondary">Back</button>
        <button
          @click="step < 3 ? step++ : handleSubmit()"
          class="flex-1 btn-primary py-3.5 !text-sm"
          :disabled="isSubmitting"
        >
          {{ isSubmitting ? 'Sharing...' : step < 3 ? 'Next step →' : 'Share Recipe' }}
        </button>
      </footer>

    </div>
  </BaseModal>
</template>

<style scoped>
@keyframes popIn {
  from { opacity: 0; transform: scale(0); }
  to { opacity: 1; transform: scale(1); }
}
.animate-popIn {
  animation: popIn 0.5s cubic-bezier(0.34, 1.56, 0.64, 1);
}
</style>
