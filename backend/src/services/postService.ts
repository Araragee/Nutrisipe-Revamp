import type { Prisma } from '@prisma/client'
import { createPantryMatcher } from './pantryMatch'
import { prisma } from '../lib/prisma'
import { AppError } from '../middleware/errorHandler'
import { transformPost } from '../utils/modelTransformer'
import { visibleUserFilter } from './blockService'
import { resolveNutrition } from './recipeNutrition'

interface PreferenceFilters {
  positive: string[]
  negative: string[]
}

async function getPreferenceFilters(userId: string): Promise<PreferenceFilters> {
  const prefs = await prisma.userPreference.findUnique({ where: { userId } })
  if (!prefs) return { positive: [], negative: [] }
  const safeParse = (s: string): string[] => {
    try {
      const arr = JSON.parse(s)
      return Array.isArray(arr) ? arr.filter((x: any) => typeof x === 'string' && x.length > 0) : []
    } catch {
      return []
    }
  }
  const dietary = safeParse(prefs.dietary)
  const cuisines = safeParse(prefs.cuisines)
  const allergies = safeParse(prefs.allergies)
  const positive = [...dietary, ...cuisines].map((t) => t.toLowerCase())
  const negative = allergies.map((t) => t.toLowerCase())
  return { positive, negative }
}

function buildTagOrFilter(keywords: string[]) {
  if (keywords.length === 0) return undefined
  return {
    OR: keywords.flatMap((kw) => [
      { tags: { contains: kw, mode: 'insensitive' as const } },
      { tags: { contains: kw.toLowerCase(), mode: 'insensitive' as const } },
      { category: { contains: kw, mode: 'insensitive' as const } },
    ]),
  }
}

function interleave<T extends { id: string }>(...lists: T[][]): T[] {
  const result: T[] = []
  const seen = new Set<string>()
  const maxLen = Math.max(0, ...lists.map((l) => l.length))
  for (let i = 0; i < maxLen; i++) {
    for (const list of lists) {
      const item = list[i]
      if (item && !seen.has(item.id)) {
        seen.add(item.id)
        result.push(item)
      }
    }
  }
  return result
}

function buildTagNotFilter(keywords: string[]) {
  if (keywords.length === 0) return undefined
  return {
    NOT: {
      OR: keywords.flatMap((kw) => [
        { tags: { contains: kw, mode: 'insensitive' as const } },
        { tags: { contains: kw.toLowerCase(), mode: 'insensitive' as const } },
      ]),
    },
  }
}

interface CreatePostData {
  title: string
  description?: string
  imageUrl: string
  category: string
  tags: string[]
  isPublic?: boolean
  recipe?: {
    servings?: number
    prepTime?: number
    cookTime?: number
    totalTime?: number | null
    difficulty?: string
    ingredients: any
    instructions: any
    nutrition?: any
    nutritionMode?: 'auto' | 'custom'
  }
}

export async function getFollowingFeed(userId: string, page: number = 1, limit: number = 20) {
  const skip = (page - 1) * limit
  const visibleAuthor = { isBanned: false, ...visibleUserFilter(userId) }

  const followedUsers = await prisma.follow.findMany({
    where: { followerId: userId },
    select: { followingId: true },
  })

  const followedUserIds = followedUsers.map(f => f.followingId)

  if (followedUserIds.length === 0) {
    return {
      posts: [],
      pagination: {
        page,
        limit,
        total: 0,
        totalPages: 0,
      },
    }
  }

  const posts = await prisma.post.findMany({
    where: {
      userId: { in: followedUserIds },
      isPublic: true,
      user: visibleAuthor,
    },
    take: limit,
    skip,
    orderBy: { createdAt: 'desc' },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          displayName: true,
          avatarUrl: true,
        },
      },
    },
  })

  const postIds = posts.map(p => p.id)

  const [likes, saves] = await Promise.all([
    prisma.like.findMany({
      where: {
        userId,
        postId: { in: postIds },
      },
      select: { postId: true },
    }),
    prisma.save.findMany({
      where: {
        userId,
        postId: { in: postIds },
      },
      select: { postId: true },
    }),
  ])

  const likedPostIds = new Set(likes.map(l => l.postId))
  const savedPostIds = new Set(saves.map(s => s.postId))

  const postsWithEngagement = posts.map(post => {
    const transformed = transformPost(post)
    return {
      ...transformed,
      isLiked: likedPostIds.has(post.id),
      isSaved: savedPostIds.has(post.id),
    }
  })

  const total = await prisma.post.count({
    where: {
      userId: { in: followedUserIds },
      isPublic: true,
      user: visibleAuthor,
    },
  })

  return {
    posts: postsWithEngagement,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  }
}

export async function getRelatedPosts(postId: string, userId?: string, limit: number = 6) {
  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: { category: true, tags: true },
  })

  if (!post) {
    throw new AppError(404, 'Post not found')
  }

  const tags = JSON.parse(post.tags || '[]')

  const relatedPosts = await prisma.post.findMany({
    where: {
      id: { not: postId },
      isPublic: true,
      user: { isBanned: false },
      OR: [
        { category: post.category },
        ...tags.map((tag: string) => ({ tags: { contains: tag, mode: 'insensitive' as const } })),
      ],
    },
    take: limit,
    orderBy: { createdAt: 'desc' },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          displayName: true,
          avatarUrl: true,
        },
      },
    },
  })

  const postIds = relatedPosts.map(p => p.id)

  let likedPostIds = new Set<string>()
  let savedPostIds = new Set<string>()

  if (userId) {
    const [likes, saves] = await Promise.all([
      prisma.like.findMany({
        where: {
          userId,
          postId: { in: postIds },
        },
        select: { postId: true },
      }),
      prisma.save.findMany({
        where: {
          userId,
          postId: { in: postIds },
        },
        select: { postId: true },
      }),
    ])
    likedPostIds = new Set(likes.map(l => l.postId))
    savedPostIds = new Set(saves.map(s => s.postId))
  }

  return relatedPosts.map(p => ({
    ...transformPost(p),
    isLiked: likedPostIds.has(p.id),
    isSaved: savedPostIds.has(p.id),
  }))
}

export async function getFeed(userId: string, page: number = 1, limit: number = 20) {
  const skip = (page - 1) * limit

  const [followedUsers, prefs] = await Promise.all([
    prisma.follow.findMany({
      where: { followerId: userId },
      select: { followingId: true },
    }),
    getPreferenceFilters(userId),
  ])

  const followedUserIds = followedUsers.map(f => f.followingId)
  const hasPrefs = prefs.positive.length > 0

  const followedQuota = Math.ceil(limit * 0.6)
  const preferenceQuota = hasPrefs ? Math.ceil(limit * 0.25) : 0

  const allergyFilter = buildTagNotFilter(prefs.negative)
  const userIncludeBlock = {
    user: {
      select: {
        id: true,
        username: true,
        displayName: true,
        avatarUrl: true,
      },
    },
  } as const

  const visibleAuthor = { user: { isBanned: false, ...visibleUserFilter(userId) } }

  let followedPosts: any[] = []
  if (followedUserIds.length > 0) {
    followedPosts = await prisma.post.findMany({
      where: {
        userId: { in: followedUserIds },
        isPublic: true,
        ...(allergyFilter ?? {}),
        ...visibleAuthor,
      },
      take: followedQuota,
      skip: Math.floor(skip * 0.6),
      orderBy: { createdAt: 'desc' },
      include: userIncludeBlock,
    })
  }

  const sevenDaysAgo = new Date()
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

  const excludeIds = followedPosts.map(p => p.id)

  let preferencePosts: any[] = []
  if (preferenceQuota > 0) {
    const tagFilter = buildTagOrFilter(prefs.positive)
    preferencePosts = await prisma.post.findMany({
      where: {
        isPublic: true,
        id: { notIn: excludeIds },
        ...(tagFilter ?? {}),
        ...(allergyFilter ?? {}),
        ...visibleAuthor,
      },
      take: preferenceQuota,
      skip: Math.floor(skip * 0.25),
      orderBy: [
        { likeCount: 'desc' },
        { saveCount: 'desc' },
        { createdAt: 'desc' },
      ],
      include: userIncludeBlock,
    })
  }

  const fillNeeded = limit - followedPosts.length - preferencePosts.length
  let popularPosts: any[] = []
  if (fillNeeded > 0) {
    popularPosts = await prisma.post.findMany({
      where: {
        isPublic: true,
        createdAt: { gte: sevenDaysAgo },
        id: { notIn: [...excludeIds, ...preferencePosts.map(p => p.id)] },
        ...(allergyFilter ?? {}),
        ...visibleAuthor,
      },
      take: fillNeeded,
      skip: Math.floor(skip * 0.15),
      orderBy: [
        { likeCount: 'desc' },
        { saveCount: 'desc' },
      ],
      include: userIncludeBlock,
    })
  }

  const allPosts = interleave(followedPosts, preferencePosts, popularPosts)

  const postIds = allPosts.map(p => p.id)

  const [likes, saves] = await Promise.all([
    prisma.like.findMany({
      where: {
        userId,
        postId: { in: postIds },
      },
      select: { postId: true },
    }),
    prisma.save.findMany({
      where: {
        userId,
        postId: { in: postIds },
      },
      select: { postId: true },
    }),
  ])

  const likedPostIds = new Set(likes.map(l => l.postId))
  const savedPostIds = new Set(saves.map(s => s.postId))

  const postsWithEngagement = allPosts.map(post => {
    const transformed = transformPost(post)
    return {
      ...transformed,
      isLiked: likedPostIds.has(post.id),
      isSaved: savedPostIds.has(post.id),
    }
  })

  const sevenDaysAgoForCount = new Date()
  sevenDaysAgoForCount.setDate(sevenDaysAgoForCount.getDate() - 7)

  const [followedTotal, popularTotal] = await Promise.all([
    followedUserIds.length > 0
      ? prisma.post.count({ where: { userId: { in: followedUserIds }, isPublic: true, ...visibleAuthor } })
      : Promise.resolve(0),
    prisma.post.count({
      where: {
        isPublic: true,
        createdAt: { gte: sevenDaysAgoForCount },
        NOT: { userId: { in: followedUserIds } },
        ...visibleAuthor,
      },
    }),
  ])
  const total = followedTotal + popularTotal

  return {
    posts: postsWithEngagement,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  }
}

export async function getPostById(postId: string, userId?: string) {
  const post = await prisma.post.findUnique({
    where: { id: postId, ...(userId && { user: visibleUserFilter(userId) }) },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          displayName: true,
          avatarUrl: true,
          bio: true,
          followerCount: true,
          followingCount: true,
          isBanned: true,
        },
      },
      recipe: true,
    },
  })

  if (!post || post.user.isBanned) {
    throw new AppError(404, 'Post not found')
  }

  if (!post.isPublic) {
    throw new AppError(403, 'Post is not public')
  }

  if (userId) {
    const isOwnPost = post.userId === userId
    const [isLiked, isSaved, follow] = await Promise.all([
      prisma.like.findUnique({
        where: {
          userId_postId: { userId, postId: post.id },
        },
      }),
      prisma.save.findUnique({
        where: {
          userId_postId: { userId, postId: post.id },
        },
      }),
      isOwnPost
        ? Promise.resolve(null)
        : prisma.follow.findUnique({
            where: {
              followerId_followingId: { followerId: userId, followingId: post.userId },
            },
          }),
    ])

    const transformed = transformPost(post)
    return {
      ...transformed,
      isLiked: !!isLiked,
      isSaved: !!isSaved,
      user: {
        ...transformed.user,
        isFollowing: !!follow,
      },
    }
  }

  return transformPost(post)
}

export async function getPostsByUser(targetUserId: string, currentUserId: string | undefined, page: number = 1, limit: number = 20, isPublic?: boolean) {
  const skip = (page - 1) * limit

  let whereClause: any = { userId: targetUserId, user: { isBanned: false } }
  if (targetUserId !== currentUserId || isPublic === true) {
    whereClause.isPublic = true
  } else if (isPublic === false) {
    whereClause.isPublic = false
  }

  const posts = await prisma.post.findMany({
    where: whereClause,
    take: limit,
    skip,
    orderBy: { createdAt: 'desc' },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          displayName: true,
          avatarUrl: true,
        },
      },
    },
  })

  let postsWithEngagement = posts

  if (currentUserId) {
    const postIds = posts.map(p => p.id)

    const [likes, saves] = await Promise.all([
      prisma.like.findMany({
        where: {
          userId: currentUserId,
          postId: { in: postIds },
        },
      }),
      prisma.save.findMany({
        where: {
          userId: currentUserId,
          postId: { in: postIds },
        },
      }),
    ])

    const likedPostIds = new Set(likes.map(l => l.postId))
    const savedPostIds = new Set(saves.map(s => s.postId))

    postsWithEngagement = posts.map(post => {
      const transformed = transformPost(post)
      return {
        ...transformed,
        isLiked: likedPostIds.has(post.id),
        isSaved: savedPostIds.has(post.id),
      }
    })
  } else {
    postsWithEngagement = posts.map(post => transformPost(post))
  }

  const total = await prisma.post.count({
    where: whereClause,
  })

  return {
    posts: postsWithEngagement,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  }
}

export async function createPost(userId: string, data: CreatePostData) {
  const { recipe, ...postData } = data
  if (recipe) recipe.nutrition = await resolveNutrition(recipe)

  const post = await prisma.post.create({
    data: {
      userId,
      title: postData.title,
      description: postData.description,
      imageUrl: postData.imageUrl,
      category: postData.category,
      tags: JSON.stringify(postData.tags || []),
      isPublic: postData.isPublic ?? true,
      recipe: recipe ? {
        create: {
          servings: recipe.servings,
          prepTime: recipe.prepTime,
          cookTime: recipe.cookTime,
          totalTime: recipe.totalTime,
          difficulty: recipe.difficulty,
          ingredients: JSON.stringify(recipe.ingredients || []),
          instructions: JSON.stringify(recipe.instructions || []),
          nutrition: recipe.nutrition ? JSON.stringify(recipe.nutrition) : undefined,
        }
      } : undefined
    },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          displayName: true,
          avatarUrl: true,
        },
      },
      recipe: true,
    },
  })

  return transformPost(post)
}

export async function updatePost(postId: string, userId: string, data: Partial<CreatePostData>) {
  const post = await prisma.post.findUnique({
    where: { id: postId },
    include: { recipe: true }
  })

  if (!post) {
    throw new AppError(404, 'Post not found')
  }

  if (post.userId !== userId) {
    throw new AppError(403, 'Not authorized to update this post')
  }

  const { recipe, ...postData } = data
  if (recipe && (recipe.nutrition || recipe.nutritionMode)) recipe.nutrition = await resolveNutrition(recipe)

  const updatedPost = await prisma.post.update({
    where: { id: postId },
    data: {
      tags: postData.tags ? JSON.stringify(postData.tags) : undefined,
      recipe: recipe ? {
        upsert: {
          create: {
            servings: recipe.servings,
            prepTime: recipe.prepTime,
            cookTime: recipe.cookTime,
            totalTime: recipe.totalTime,
            difficulty: recipe.difficulty,
            ingredients: JSON.stringify(recipe.ingredients || []),
            instructions: JSON.stringify(recipe.instructions || []),
            nutrition: recipe.nutrition ? JSON.stringify(recipe.nutrition) : undefined,
          },
          update: {
            servings: recipe.servings,
            prepTime: recipe.prepTime,
            cookTime: recipe.cookTime,
            totalTime: recipe.totalTime,
            difficulty: recipe.difficulty,
            ingredients: recipe.ingredients ? JSON.stringify(recipe.ingredients) : undefined,
            instructions: recipe.instructions ? JSON.stringify(recipe.instructions) : undefined,
            nutrition: recipe.nutrition ? JSON.stringify(recipe.nutrition) : undefined,
          }
        }
      } : undefined
    },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          displayName: true,
          avatarUrl: true,
        },
      },
      recipe: true,
    },
  })

  return transformPost(updatedPost)
}

export async function deletePost(postId: string, userId: string) {
  const post = await prisma.post.findUnique({
    where: { id: postId },
  })

  if (!post) {
    throw new AppError(404, 'Post not found')
  }

  if (post.userId !== userId) {
    throw new AppError(403, 'Not authorized to delete this post')
  }

  await prisma.post.delete({
    where: { id: postId },
  })

  return { success: true }
}

async function searchPantry(
  where: Prisma.PostWhereInput,
  orderBy: Prisma.PostOrderByWithRelationInput[],
  pantry: string[],
) {
  const catalog = await prisma.ingredient.findMany({ select: { food_item: true, alt_name: true } })
  const matchPantry = createPantryMatcher(pantry, catalog)
  const ready: { id: string; missingIngredient: null }[] = []
  const missingOne: { id: string; missingIngredient: string }[] = []
  const batchSize = 200
  let cursor: string | undefined

  while (true) {
    const batch = await prisma.post.findMany({
      where,
      orderBy,
      take: batchSize,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: { id: true, recipe: { select: { ingredients: true } } },
    })
    for (const post of batch) {
      const match = post.recipe && matchPantry(post.recipe.ingredients)
      if (!match) continue
      const { missingIngredient } = match
      if (missingIngredient === null) ready.push({ id: post.id, missingIngredient })
      else missingOne.push({ id: post.id, missingIngredient })
    }
    if (batch.length < batchSize) break
    cursor = batch[batch.length - 1].id
  }

  return [...ready, ...missingOne]
}

export async function searchPosts(
  query: string,
  userId?: string,
  category?: string,
  page: number = 1,
  limit: number = 20,
  filters: { ingredients?: string[]; difficulty?: string } = {}
) {
  const skip = (page - 1) * limit

  const where: Prisma.PostWhereInput = {
    isPublic: true,
    user: { isBanned: false, ...visibleUserFilter(userId) },
  }

  if (query) {
    where.OR = [
      { title: { contains: query, mode: 'insensitive' } },
      { description: { contains: query, mode: 'insensitive' } },
      { tags: { contains: query, mode: 'insensitive' } },
    ]
  }

  if (category) {
    where.category = category
  }

  const difficulty = filters.difficulty
    ? { equals: filters.difficulty, mode: 'insensitive' as const }
    : undefined
  const pantry = filters.ingredients?.length ? filters.ingredients : null
  if (difficulty) where.recipe = { is: { difficulty } }
  else if (pantry) where.recipe = { isNot: null }

  const orderBy = [{ createdAt: 'desc' }, { id: 'desc' }] satisfies Prisma.PostOrderByWithRelationInput[]
  const include = {
    user: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
    recipe: true,
  } satisfies Prisma.PostInclude

  const pantryMatches = pantry ? await searchPantry(where, orderBy, pantry) : null
  const pantryPage = pantryMatches?.slice(skip, skip + limit)
  const [posts, total] = pantryPage && pantryMatches
    ? [
        pantryPage.length
          ? await prisma.post.findMany({ where: { ...where, id: { in: pantryPage.map(match => match.id) } }, include })
          : [],
        pantryMatches.length,
      ] as const
    : await Promise.all([
        prisma.post.findMany({ where, take: limit, skip, orderBy, include }),
        prisma.post.count({ where }),
      ])

  const postsById = new Map(posts.map(post => [post.id, post]))
  const orderedPosts = pantryPage
    ? pantryPage.flatMap(match => {
        const post = postsById.get(match.id)
        return post ? [{ ...post, pantryMatch: { missingIngredient: match.missingIngredient } }] : []
      })
    : posts

  let likedPostIds = new Set<string>()
  let savedPostIds = new Set<string>()

  if (userId) {
    const postIds = orderedPosts.map((p) => p.id)
    const [likes, saves] = await Promise.all([
      prisma.like.findMany({
        where: { userId, postId: { in: postIds } },
        select: { postId: true },
      }),
      prisma.save.findMany({
        where: { userId, postId: { in: postIds } },
        select: { postId: true },
      }),
    ])
    likedPostIds = new Set(likes.map((l) => l.postId))
    savedPostIds = new Set(saves.map((s) => s.postId))
  }

  return {
    posts: orderedPosts.map((post) => ({
      ...transformPost(post),
      ...('pantryMatch' in post ? { pantryMatch: post.pantryMatch } : {}),
      isLiked: likedPostIds.has(post.id),
      isSaved: savedPostIds.has(post.id),
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  }
}

export async function getAllIngredients() {
  const recipes = await prisma.recipe.findMany({
    select: { ingredients: true },
  })

  const ingredientNames = new Set<string>()

  recipes.forEach((recipe) => {
    try {
      const ingredients = typeof recipe.ingredients === 'string' ? JSON.parse(recipe.ingredients) : recipe.ingredients
      if (Array.isArray(ingredients)) {
        ingredients.forEach((ing: any) => {
          if (ing && typeof ing.name === 'string') {
            ingredientNames.add(ing.name.toLowerCase().trim())
          }
        })
      }
    } catch (e) {
    }
  })

  return Array.from(ingredientNames).sort()
}

export async function getPostsByTag(tag: string, userId?: string, page: number = 1, limit: number = 20) {
  const skip = (page - 1) * limit

  const where: any = {
    isPublic: true,
    user: { isBanned: false },
    tags: { contains: tag, mode: 'insensitive' },
  }

  const [posts, total] = await Promise.all([
    prisma.post.findMany({
      where,
      take: limit,
      skip,
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatarUrl: true,
          },
        },
        recipe: true,
      },
    }),
    prisma.post.count({ where }),
  ])

  let likedPostIds = new Set<string>()
  let savedPostIds = new Set<string>()

  if (userId) {
    const postIds = posts.map((p) => p.id)
    const [likes, saves] = await Promise.all([
      prisma.like.findMany({
        where: { userId, postId: { in: postIds } },
        select: { postId: true },
      }),
      prisma.save.findMany({
        where: { userId, postId: { in: postIds } },
        select: { postId: true },
      }),
    ])
    likedPostIds = new Set(likes.map((l) => l.postId))
    savedPostIds = new Set(saves.map((s) => s.postId))
  }


  return {
    posts: posts.map((post) => ({
      ...transformPost(post),
      isLiked: likedPostIds.has(post.id),
      isSaved: savedPostIds.has(post.id),
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  }
}

export async function getRecommendations(userId: string, page: number = 1, limit: number = 20) {
  const skip = (page - 1) * limit
  const visibleAuthor = { isBanned: false, ...visibleUserFilter(userId) }

  const preferences = await prisma.userPreference.findUnique({
    where: { userId },
  })

  const prefTags = preferences ? JSON.parse(preferences.dietary || '[]') : []
  const prefCuisines = preferences ? JSON.parse(preferences.cuisines || '[]') : []
  const dislikedIngredients = preferences ? JSON.parse(preferences.allergies || '[]') : []

  const allPublicPosts = await prisma.post.findMany({
    where: {
      isPublic: true,
      NOT: { userId },
      user: visibleAuthor,
    },
    select: {
      id: true,
      category: true,
      tags: true,
      averageRating: true,
      createdAt: true,
      userId: true,
      recipe: {
        select: {
          ingredients: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  })

  const scoredPosts = allPublicPosts.map((post) => {
    let score = 0
    const tags = post.tags ? (typeof post.tags === 'string' ? JSON.parse(post.tags) : post.tags) : []
    const ingredients = post.recipe ? (typeof post.recipe.ingredients === 'string' ? JSON.parse(post.recipe.ingredients) : post.recipe.ingredients) : []
    const ingredientNames = Array.isArray(ingredients) ? ingredients.map((i: any) => i.name.toLowerCase()) : []

    const tagMatch = Array.isArray(tags) ? tags.filter((t: string) => prefTags.includes(t)).length : 0
    score += tagMatch * 1.5

    if (prefCuisines.includes(post.category)) {
      score += 2.0
    }

    score += (post.averageRating || 0) * 1.0

    const daysOld = (Date.now() - new Date(post.createdAt).getTime()) / (1000 * 60 * 60 * 24)
    if (daysOld < 5) score += (5 - daysOld) * 0.5

    if (ingredientNames.some((i: string) => dislikedIngredients.includes(i))) {
      score -= 50
    }

    return { id: post.id, score }
  })

  const sortedPosts = scoredPosts
    .filter((p) => p.score > -10)
    .sort((a, b) => b.score - a.score)
    .slice(skip, skip + limit)

  const topPostIds = sortedPosts.map((p) => p.id)
  const posts = await prisma.post.findMany({
    where: { id: { in: topPostIds }, user: visibleAuthor },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          displayName: true,
          avatarUrl: true,
        },
      },
      recipe: true,
    },
  })

  const postsMap = new Map(posts.map((p) => [p.id, p]))
  const orderedPosts = sortedPosts
    .map((sp) => postsMap.get(sp.id))
    .filter((p): p is NonNullable<typeof p> => !!p)

  const [likes, saves] = await Promise.all([
    prisma.like.findMany({
      where: { userId, postId: { in: topPostIds } },
      select: { postId: true },
    }),
    prisma.save.findMany({
      where: { userId, postId: { in: topPostIds } },
      select: { postId: true },
    }),
  ])

  const likedPostIds = new Set(likes.map((l) => l.postId))
  const savedPostIds = new Set(saves.map((s) => s.postId))
  const relevanceScoreMap = new Map(sortedPosts.map((sp) => [sp.id, sp.score]))

  return {
    posts: orderedPosts.map((post) => ({
      ...transformPost(post),
      isLiked: likedPostIds.has(post.id),
      isSaved: savedPostIds.has(post.id),
      relevanceScore: relevanceScoreMap.get(post.id),
    })),
    pagination: {
      page,
      limit,
      total: scoredPosts.length,
      totalPages: Math.ceil(scoredPosts.length / limit),
    },
  }
}

