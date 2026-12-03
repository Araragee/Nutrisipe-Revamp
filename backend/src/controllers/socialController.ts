import { Response, NextFunction } from 'express'
import { prisma } from '../lib/prisma'
import { AuthRequest } from '../middleware/auth'
import { AppError } from '../middleware/errorHandler'
import { blockUser, listBlockedUsers, lockRelationshipUsers, removeFollow, unblockUser } from '../services/blockService'
import { createNotification } from '../services/notificationService'
import { emitPostLiked, emitPostUnliked, emitPostSaved, emitPostUnsaved } from '../socket'

export async function followUserHandler(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    if (!req.userId) {
      throw new AppError(401, 'Unauthorized')
    }

    const userId = req.userId
    const { userId: targetUserId } = req.params

    if (req.userId === targetUserId) {
      throw new AppError(400, 'Cannot follow yourself')
    }

    await prisma.$transaction(async tx => {
      if (!(await lockRelationshipUsers(tx, userId, targetUserId))) throw new AppError(404, 'User not found')
      const block = await tx.userBlock.findFirst({
        where: { OR: [
          { blockerId: userId, blockedId: targetUserId },
          { blockerId: targetUserId, blockedId: userId },
        ] },
      })
      if (block) throw new AppError(403, 'You cannot follow this user')

      const existingFollow = await tx.follow.findUnique({
        where: { followerId_followingId: { followerId: userId, followingId: targetUserId } },
      })
      if (existingFollow) throw new AppError(400, 'Already following this user')

      await tx.follow.create({ data: { followerId: userId, followingId: targetUserId } })
      await tx.user.update({
        where: { id: targetUserId },
        data: { followerCount: { increment: 1 } },
      })
      await tx.user.update({
        where: { id: userId },
        data: { followingCount: { increment: 1 } },
      })
    })

    await createNotification({
      userId: targetUserId,
      actorId: req.userId,
      type: 'follow',
    })

    res.json({
      success: true,
      message: 'User followed successfully',
    })
  } catch (error) {
    next(error)
  }
}

export async function unfollowUserHandler(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    if (!req.userId) {
      throw new AppError(401, 'Unauthorized')
    }

    const userId = req.userId
    const { userId: targetUserId } = req.params
    await prisma.$transaction(async tx => {
      await lockRelationshipUsers(tx, userId, targetUserId)
      if (!(await removeFollow(tx, userId, targetUserId))) {
        throw new AppError(400, 'Not following this user')
      }
    })

    res.json({
      success: true,
      message: 'User unfollowed successfully',
    })
  } catch (error) {
    next(error)
  }
}

export async function blockUserHandler(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    if (!req.userId) throw new AppError(401, 'Unauthorized')
    await blockUser(req.userId, req.params.userId)
    res.json({ success: true })
  } catch (error) {
    next(error)
  }
}

export async function unblockUserHandler(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    if (!req.userId) throw new AppError(401, 'Unauthorized')
    await unblockUser(req.userId, req.params.userId)
    res.json({ success: true })
  } catch (error) {
    next(error)
  }
}

export async function listBlockedUsersHandler(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    if (!req.userId) throw new AppError(401, 'Unauthorized')
    const data = await listBlockedUsers(req.userId)
    res.json({ success: true, data })
  } catch (error) {
    next(error)
  }
}

export async function likePostHandler(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    if (!req.userId) {
      throw new AppError(401, 'Unauthorized')
    }

    const { postId } = req.params

    const post = await prisma.post.findUnique({
      where: { id: postId },
    })

    if (!post) {
      throw new AppError(404, 'Post not found')
    }

    const existingLike = await prisma.like.findUnique({
      where: {
        userId_postId: {
          userId: req.userId,
          postId,
        },
      },
    })

    if (existingLike) {
      throw new AppError(400, 'Already liked this post')
    }

    await prisma.$transaction([
      prisma.like.create({
        data: {
          userId: req.userId,
          postId,
        },
      }),
      prisma.post.update({
        where: { id: postId },
        data: { likeCount: { increment: 1 } },
      }),
    ])

    await createNotification({
      userId: post.userId,
      actorId: req.userId,
      type: 'like',
      postId: postId,
    })

    const updatedPost = await prisma.post.findUnique({
      where: { id: postId },
      select: { likeCount: true },
    })

    emitPostLiked(postId, req.userId, updatedPost?.likeCount || 0)

    res.json({
      success: true,
      message: 'Post liked successfully',
      data: { likeCount: updatedPost?.likeCount },
    })
  } catch (error) {
    next(error)
  }
}

export async function unlikePostHandler(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    if (!req.userId) {
      throw new AppError(401, 'Unauthorized')
    }

    const { postId } = req.params

    const existingLike = await prisma.like.findUnique({
      where: {
        userId_postId: {
          userId: req.userId,
          postId,
        },
      },
    })

    if (!existingLike) {
      throw new AppError(400, 'Not liked this post')
    }

    await prisma.$transaction([
      prisma.like.delete({
        where: {
          userId_postId: {
            userId: req.userId,
            postId,
          },
        },
      }),
      prisma.post.update({
        where: { id: postId },
        data: { likeCount: { decrement: 1 } },
      }),
    ])

    const updatedPost = await prisma.post.findUnique({
      where: { id: postId },
      select: { likeCount: true },
    })

    emitPostUnliked(postId, req.userId, updatedPost?.likeCount || 0)

    res.json({
      success: true,
      message: 'Post unliked successfully',
      data: { likeCount: updatedPost?.likeCount },
    })
  } catch (error) {
    next(error)
  }
}

export async function savePostHandler(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    if (!req.userId) {
      throw new AppError(401, 'Unauthorized')
    }

    const { postId } = req.params

    const post = await prisma.post.findUnique({
      where: { id: postId },
    })

    if (!post) {
      throw new AppError(404, 'Post not found')
    }

    const existingSave = await prisma.save.findUnique({
      where: {
        userId_postId: {
          userId: req.userId,
          postId,
        },
      },
    })

    if (existingSave) {
      throw new AppError(400, 'Already saved this post')
    }

    await prisma.$transaction([
      prisma.save.create({
        data: {
          userId: req.userId,
          postId,
        },
      }),
      prisma.post.update({
        where: { id: postId },
        data: { saveCount: { increment: 1 } },
      }),
    ])

    const updatedPost = await prisma.post.findUnique({
      where: { id: postId },
      select: { saveCount: true },
    })

    emitPostSaved(postId, req.userId, updatedPost?.saveCount || 0)

    res.json({
      success: true,
      message: 'Post saved successfully',
      data: { saveCount: updatedPost?.saveCount },
    })
  } catch (error) {
    next(error)
  }
}

export async function unsavePostHandler(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    if (!req.userId) {
      throw new AppError(401, 'Unauthorized')
    }

    const { postId } = req.params

    const existingSave = await prisma.save.findUnique({
      where: {
        userId_postId: {
          userId: req.userId,
          postId,
        },
      },
    })

    if (!existingSave) {
      throw new AppError(400, 'Not saved this post')
    }

    await prisma.$transaction([
      prisma.save.delete({
        where: {
          userId_postId: {
            userId: req.userId,
            postId,
          },
        },
      }),
      prisma.post.update({
        where: { id: postId },
        data: { saveCount: { decrement: 1 } },
      }),
    ])

    const updatedPost = await prisma.post.findUnique({
      where: { id: postId },
      select: { saveCount: true },
    })

    emitPostUnsaved(postId, req.userId, updatedPost?.saveCount || 0)

    res.json({
      success: true,
      message: 'Post unsaved successfully',
      data: { saveCount: updatedPost?.saveCount },
    })
  } catch (error) {
    next(error)
  }
}
