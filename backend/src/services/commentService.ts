import { deleteFile, saveImage } from './storageService'
import { logger } from '../utils/logger'
import { prisma } from '../lib/prisma'
import { AppError } from '../middleware/errorHandler'
import { createNotification } from './notificationService'
import { processMentions } from './mentionService'
import { emitPostCommented } from '../socket'
import { visibleUserFilter } from './blockService'

interface CreateCommentData {
  postId: string
  content: string
  parentId?: string
  photoPath?: string
}

async function findVisiblePost(postId: string, userId?: string, requireRecipe = false) {
  const post = await prisma.post.findFirst({
    where: {
      id: postId,
      OR: [{ isPublic: true, user: { isBanned: false, ...visibleUserFilter(userId) } }, ...(userId ? [{ userId }] : [])],
      ...(requireRecipe ? { recipe: { isNot: null } } : {}),
    },
    select: { userId: true },
  })
  if (!post) throw new AppError(404, 'Post not found')
  return post
}

export async function createComment(userId: string, data: CreateCommentData) {
  const { postId, content, parentId, photoPath } = data
  const post = await findVisiblePost(postId, userId, !!photoPath)

  if (parentId) {
    const parent = await prisma.comment.findUnique({
      where: { id: parentId },
    })
    if (!parent || parent.postId !== postId) {
      throw new AppError(404, 'Parent comment not found')
    }
  }

  const photo = photoPath ? await saveImage(photoPath) : null
  const [comment] = await prisma.$transaction([
    prisma.comment.create({
      data: {
        userId,
        postId,
        content,
        parentId,
        imageUrl: photo?.url,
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
      },
    }),
    prisma.post.update({
      where: { id: postId },
      data: {
        commentCount: {
          increment: 1,
        },
      },
    }),
  ]).catch(async (error: unknown) => {
    if (photo) await deleteFile(photo.publicId)
    throw error
  })

  try {
    if (post.userId !== userId) {
      await createNotification({
        userId: post.userId,
        actorId: userId,
        type: 'comment',
        postId: postId,
        commentId: comment.id,
      })
    }

    if (parentId) {
      const parentComment = await prisma.comment.findUnique({
        where: { id: parentId },
      })
      if (parentComment && parentComment.userId !== userId && parentComment.userId !== post.userId) {
        await createNotification({
          userId: parentComment.userId,
          actorId: userId,
          type: 'comment',
          postId: postId,
          commentId: comment.id,
        })
      }
    }

    await processMentions(content, userId, 'COMMENT', postId, comment.id)

    const updatedPost = await prisma.post.findUnique({
      where: { id: postId },
      select: { commentCount: true }
    })
    emitPostCommented(postId, comment.id, userId, updatedPost?.commentCount || 0)
  } catch (error) {
    logger.error('Failed to notify after publishing comment:', error)
  }

  return comment
}

export async function getCommentsByPost(
  postId: string,
  page: number = 1,
  limit: number = 20,
  parentId: string | null = null,
  userId?: string
) {
  await findVisiblePost(postId, userId)
  const skip = (page - 1) * limit
  const visibleAuthor = { isBanned: false, ...visibleUserFilter(userId) }
  const where = { postId, parentId: parentId || null, user: visibleAuthor }

  const [comments, total] = await Promise.all([
    prisma.comment.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatarUrl: true,
          },
        },
        _count: {
          select: { replies: userId ? { where: { user: visibleUserFilter(userId) } } : true },
        }
      },
      orderBy: {
        createdAt: 'desc',
      },
      skip,
      take: limit,
    }),
    prisma.comment.count({ where }),
  ])

  return {
    comments,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  }
}

export async function deleteComment(commentId: string, userId: string) {
  const comment = await prisma.comment.findUnique({
    where: { id: commentId },
  })

  if (!comment) {
    throw new AppError(404, 'Comment not found')
  }

  if (comment.userId !== userId) {
    throw new AppError(403, 'You can only delete your own comments')
  }

  await prisma.$transaction([
    prisma.comment.delete({
      where: { id: commentId },
    }),
    prisma.post.update({
      where: { id: comment.postId },
      data: {
        commentCount: {
          decrement: 1,
        },
      },
    }),
  ])

  if (comment.imageUrl) await deleteFile(comment.imageUrl)
  return { success: true }
}

export async function updateComment(
  commentId: string,
  userId: string,
  content: string
) {
  const comment = await prisma.comment.findUnique({
    where: { id: commentId },
  })

  if (!comment) {
    throw new AppError(404, 'Comment not found')
  }

  if (comment.userId !== userId) {
    throw new AppError(403, 'You can only edit your own comments')
  }

  const updatedComment = await prisma.comment.update({
    where: { id: commentId },
    data: { content },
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

  await prisma.mention.deleteMany({
    where: { commentId }
  })

  await processMentions(content, userId, 'COMMENT', comment.postId, commentId)

  return updatedComment
}
