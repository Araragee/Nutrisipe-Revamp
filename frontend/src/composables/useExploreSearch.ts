import { ref, computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { postsApi } from '@/http/endpoints/posts'
import { searchApi } from '@/http/endpoints/search'
import { logger } from '@/utils/logger'
import type { Post } from '@/types/Post'
import type { UserBasic } from '@/types/User'

export type SearchType = 'all' | 'recipes' | 'people' | 'pantry'

export function useExploreSearch() {
  const route = useRoute()

  const searchQuery = ref('')
  const searchType = ref<SearchType>('all')
  const difficulty = ref('')
  const postResults = ref<Post[] | null>(null)
  const userResults = ref<UserBasic[] | null>(null)
  const isSearching = ref(false)
  const searchError = ref(false)
  const resultsQuery = ref('')
  const pantryPage = ref(1)
  const pantryPageCount = ref(0)
  let searchRequest = 0

  const hasResults = computed(
    () => postResults.value !== null || userResults.value !== null,
  )
  const showingResultsHeader = computed(() => hasResults.value || isSearching.value || searchError.value)

  function clearResults() {
    searchRequest++
    isSearching.value = false
    searchError.value = false
    postResults.value = null
    userResults.value = null
  }

  function setFilter(value: SearchType) {
    if (searchType.value === value) return
    searchType.value = value
    if (searchQuery.value.trim()) runSearch()
  }

  function setDifficulty(value: string) {
    if (difficulty.value === value) return
    difficulty.value = value
    if (searchQuery.value.trim()) runSearch()
  }

  async function runSearch(page = 1) {
    const q = searchQuery.value.trim()
    if (!q) {
      clearResults()
      return
    }

    const request = ++searchRequest
    const type = searchType.value
    resultsQuery.value = q
    searchError.value = false
    isSearching.value = true
    try {
      const recipeFilters = difficulty.value ? { difficulty: difficulty.value } : {}
      if (type === 'pantry' || type === 'recipes') {
        const { data } = type === 'pantry'
          ? await postsApi.search('', page, 20, { ...recipeFilters, ingredients: q })
          : await postsApi.search(q, 1, 20, recipeFilters)
        if (request !== searchRequest) return
        postResults.value = data.data
        userResults.value = []
        pantryPage.value = data.pagination.page
        pantryPageCount.value = data.pagination.totalPages
      } else {
        const { data } = await searchApi.search({ q, type: type === 'people' ? 'users' : 'all', limit: type === 'people' ? 30 : 20 })
        if (request !== searchRequest) return
        postResults.value = data.data.posts ?? []
        userResults.value = data.data.users ?? []
      }
    } catch (error) {
      if (request === searchRequest) searchError.value = true
      logger.error('Search error:', error)
    } finally {
      if (request === searchRequest) isSearching.value = false
    }
  }

  async function searchTag(tag: string) {
    searchType.value = 'recipes'
    searchQuery.value = tag
    await runSearch()
  }

  function applyQueryParam() {
    const q = (route.query.q as string)?.trim()
    if (q && q !== searchQuery.value) {
      searchQuery.value = q
      runSearch()
    }
  }

  watch(() => route.query.q, applyQueryParam, { immediate: true })

  return {
    searchQuery,
    searchType,
    difficulty,
    postResults,
    userResults,
    isSearching,
    searchError,
    resultsQuery,
    pantryPage,
    pantryPageCount,
    hasResults,
    showingResultsHeader,
    runSearch,
    clearResults,
    setFilter,
    setDifficulty,
    searchTag,
  }
}
