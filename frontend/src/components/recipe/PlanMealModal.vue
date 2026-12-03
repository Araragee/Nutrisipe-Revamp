<script setup lang="ts">
import { ref } from 'vue'
import BaseModal from '@/components/base/BaseModal.vue'
import { mealPlansApi, MEAL_SLOTS, type MealPlan, type MealSlot } from '@/http/endpoints/mealPlans'
import { toLocalIsoDate } from '@/utils/date'

const props = defineProps<{
  postId: string
  recipeTitle: string
  servings: number
  plan?: MealPlan
}>()

const emit = defineEmits<{
  close: []
  saved: [plan: MealPlan]
}>()

const date = ref(props.plan?.date.slice(0, 10) ?? toLocalIsoDate(new Date()))
const slot = ref<MealSlot>(props.plan?.slot ?? 'dinner')
const servings = ref(Math.min(50, Math.max(1, props.servings)))
const saving = ref(false)
const error = ref('')

function close() {
  if (!saving.value) emit('close')
}

async function save() {
  if (saving.value) return
  saving.value = true
  error.value = ''
  try {
    const selection = { date: date.value, slot: slot.value, servings: servings.value }
    const { data } = props.plan
      ? await mealPlansApi.update(props.plan.id, selection)
      : await mealPlansApi.create({ postId: props.postId, ...selection })
    emit('saved', data.data)
  } catch {
    error.value = 'Couldn’t save this meal. Try again.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <BaseModal :show="true" :title="plan ? 'Edit planned meal' : 'Plan this meal'" @close="close">
    <form class="space-y-4" @submit.prevent="save">
      <p class="text-sm font-semibold">{{ recipeTitle }}</p>
      <fieldset class="grid grid-cols-2 gap-4" :disabled="saving">
        <label class="col-span-2 block text-sm font-semibold">
          Date
          <input v-model="date" class="mt-1 w-full rounded-xl border-border bg-background-secondary" type="date" required />
        </label>
        <div>
          <label for="plan-meal-slot" class="block text-sm font-semibold">Meal</label>
          <select id="plan-meal-slot" v-model="slot" class="mt-1 w-full rounded-xl border-border bg-background-secondary capitalize">
            <option v-for="meal in MEAL_SLOTS" :key="meal" :value="meal">{{ meal }}</option>
          </select>
        </div>
        <label class="block text-sm font-semibold">
          Servings
          <input v-model.number="servings" class="mt-1 w-full rounded-xl border-border bg-background-secondary" type="number" min="1" max="50" required />
        </label>
      </fieldset>
      <p v-if="error" role="alert" class="text-sm text-red-600 dark:text-red-400">{{ error }}</p>
      <button class="btn-primary w-full disabled:opacity-50" type="submit" :disabled="saving">
        {{ saving ? 'Saving…' : plan ? 'Save changes' : 'Add to meal plan' }}
      </button>
    </form>
  </BaseModal>
</template>
