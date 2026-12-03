<script setup lang="ts">
import { onUnmounted, ref } from 'vue'
import BaseModal from '@/components/base/BaseModal.vue'
import { commentsApi } from '@/http/endpoints/comments'
import type { Comment } from '@/types/Comment'

const props = defineProps<{ postId: string; recipeTitle: string }>()
const emit = defineEmits<{ close: []; published: [comment: Comment] }>()

const photo = ref<File | null>(null)
const preview = ref('')
const content = ref('')
const error = ref('')
const submitting = ref(false)
const photoTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif']

function setPhoto(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (preview.value) URL.revokeObjectURL(preview.value)
  photo.value = null
  preview.value = ''
  error.value = ''

  if (!file) return
  if (!photoTypes.includes(file.type) || file.size > 5 * 1024 * 1024) {
    input.value = ''
    error.value = 'Choose a JPEG, PNG, WebP, or GIF photo up to 5 MB.'
    return
  }
  photo.value = file
  preview.value = URL.createObjectURL(file)
}

async function publish() {
  if (!photo.value || !content.value.trim() || submitting.value) return
  submitting.value = true
  error.value = ''
  try {
    const { data } = await commentsApi.createCookedPhoto(props.postId, content.value.trim(), photo.value)
    emit('published', data.data)
  } catch {
    error.value = 'Couldn’t share your photo. Try again.'
  } finally {
    submitting.value = false
  }
}

onUnmounted(() => {
  if (preview.value) URL.revokeObjectURL(preview.value)
})
</script>

<template>
  <BaseModal :show="true" title="I made this" @close="!submitting && $emit('close')">
    <form class="space-y-4" @submit.prevent="publish">
      <p class="text-sm text-text-muted">Share how {{ recipeTitle }} turned out in the recipe’s comments.</p>
      <fieldset class="space-y-4" :disabled="submitting">
        <label class="block text-sm font-semibold">
          Photo
          <input type="file" :accept="photoTypes.join(',')" class="mt-1 block w-full rounded-xl border border-border bg-background-secondary p-2 text-sm" required @change="setPhoto" />
        </label>
        <img v-if="preview" :src="preview" alt="Preview of your dish" class="max-h-48 w-full rounded-xl bg-background-secondary object-contain" />
        <label class="block text-sm font-semibold">
          Note
          <textarea v-model="content" maxlength="1000" rows="3" required class="mt-1 w-full rounded-xl border-border bg-background-secondary" placeholder="How did it turn out?" />
        </label>
      </fieldset>
      <p v-if="error" role="alert" class="text-sm text-red-600 dark:text-red-400">{{ error }}</p>
      <button type="submit" class="btn-primary w-full disabled:opacity-50" :disabled="!photo || !content.trim() || submitting">
        {{ submitting ? 'Sharing…' : 'Share photo and note' }}
      </button>
    </form>
  </BaseModal>
</template>
