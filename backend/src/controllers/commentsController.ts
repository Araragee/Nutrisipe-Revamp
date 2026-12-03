import { open, unlink } from 'node:fs/promises'
import { Response, NextFunction } from 'express'
import { z } from 'zod'
import * as commentService from '../services/commentService'
import { AuthRequest } from '../middleware/auth'
import { AppError } from '../middleware/errorHandler'
import { parsePagination } from '../utils/pagination'

const createCommentSchema = z.object({
  postId: z.string().uuid(),
  content: z.string().min(1).max(1000),
  parentId: z.string().uuid().optional(),
})

const updateCommentSchema = z.object({
  content: z.string().min(1).max(1000),
})

export async function createCommentHandler(
  req: AuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.userId) {
      throw new AppError(401, 'Unauthorized')
    }

    const validated = createCommentSchema.parse(req.body)
    const comment = await commentService.createComment(req.userId, validated)

    res.status(201).json({
      success: true,
      data: comment,
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new AppError(400, error.errors[0].message))
    } else {
      next(error)
    }
  }
}

const cookedCommentSchema = createCommentSchema.pick({ postId: true }).extend({
  content: z.string().trim().min(1).max(1000),
})

const photoSignatures: Record<string, [number, string][]> = {
  'image/jpeg': [[0, 'ffd8ff']],
  'image/jpg': [[0, 'ffd8ff']],
  'image/png': [[0, '89504e470d0a1a0a']],
  'image/gif': [[0, '47494638']],
  'image/webp': [[0, '52494646'], [8, '57454250']],
}

export async function createCookedCommentHandler(req: AuthRequest, res: Response, next: NextFunction) {
  const photoPath: string | undefined = req.file?.path
  try {
    if (!req.userId) throw new AppError(401, 'Unauthorized')
    const submission = cookedCommentSchema.parse(req.body)
    if (!photoPath) throw new AppError(400, 'Choose a photo of your dish')
    const signature = photoSignatures[req.file.mimetype]
    const photo = await open(photoPath, 'r')
    try {
      const header = Buffer.alloc(12)
      const { bytesRead } = await photo.read(header)
      if (!signature?.every(([offset, hex]) => {
        const expected = Buffer.from(hex, 'hex')
        return bytesRead >= offset + expected.length && header.subarray(offset, offset + expected.length).equals(expected)
      })) throw new AppError(400, 'The file does not match its image format')
    } finally {
      await photo.close()
    }
    const comment = await commentService.createComment(req.userId, { ...submission, photoPath })
    res.status(201).json({ success: true, data: comment })
  } catch (error) {
    next(error instanceof z.ZodError ? new AppError(400, error.errors[0].message) : error)
  } finally {
    if (photoPath) await unlink(photoPath).catch(() => {})
  }
}

export async function getCommentsByPostHandler(
  req: AuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const { postId } = req.params
    const { page, limit } = parsePagination(req)
    const parentId = req.query.parentId as string | undefined

    const result = await commentService.getCommentsByPost(postId, page, limit, parentId, req.userId)

    res.json({
      success: true,
      data: result.comments,
      pagination: result.pagination,
    })
  } catch (error) {
    next(error)
  }
}


export async function deleteCommentHandler(
  req: AuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.userId) {
      throw new AppError(401, 'Unauthorized')
    }

    const { commentId } = req.params
    await commentService.deleteComment(commentId, req.userId)

    res.json({
      success: true,
      message: 'Comment deleted successfully',
    })
  } catch (error) {
    next(error)
  }
}

export async function updateCommentHandler(
  req: AuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.userId) {
      throw new AppError(401, 'Unauthorized')
    }

    const { commentId } = req.params
    const validated = updateCommentSchema.parse(req.body)

    const comment = await commentService.updateComment(
      commentId,
      req.userId,
      validated.content
    )

    res.json({
      success: true,
      data: comment,
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new AppError(400, error.errors[0].message))
    } else {
      next(error)
    }
  }
}
