import type { Prisma } from '@prisma/client'
import { prisma } from '../lib/prisma'
import { AppError } from '../middleware/errorHandler'

export function visibleUserFilter(viewerId?: string): Prisma.UserWhereInput {
  if (!viewerId) return {}
  return {
    blocks: { none: { blockedId: viewerId } },
    blockedBy: { none: { blockerId: viewerId } },
  }
}

export async function lockRelationshipUsers(tx: Prisma.TransactionClient, userId: string, targetId: string) {
  // Follow and block take the same locks in the same order, even for opposite directions.
  const users = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM users WHERE id IN (${userId}, ${targetId}) ORDER BY id FOR UPDATE
  `
  if (!users.some(user => user.id === userId)) throw new AppError(401, 'Unauthorized')
  return users.some(user => user.id === targetId)
}

export async function removeFollow(tx: Prisma.TransactionClient, followerId: string, followingId: string) {
  const { count } = await tx.follow.deleteMany({ where: { followerId, followingId } })
  if (count === 0) return false

  await tx.user.update({ where: { id: followerId }, data: { followingCount: { decrement: 1 } } })
  await tx.user.update({ where: { id: followingId }, data: { followerCount: { decrement: 1 } } })
  return true
}

export async function blockUser(blockerId: string, blockedId: string) {
  if (blockerId === blockedId) throw new AppError(400, 'Cannot block yourself')

  await prisma.$transaction(async tx => {
    if (!(await lockRelationshipUsers(tx, blockerId, blockedId))) throw new AppError(404, 'User not found')
    await tx.userBlock.upsert({
      where: { blockerId_blockedId: { blockerId, blockedId } },
      create: { blockerId, blockedId },
      update: {},
    })
    await removeFollow(tx, blockerId, blockedId)
    await removeFollow(tx, blockedId, blockerId)
  })
}

export async function unblockUser(blockerId: string, blockedId: string) {
  await prisma.userBlock.deleteMany({ where: { blockerId, blockedId } })
}

export async function listBlockedUsers(blockerId: string) {
  const blocks = await prisma.userBlock.findMany({
    where: { blockerId },
    orderBy: { createdAt: 'desc' },
    select: { blocked: { select: { id: true, username: true, displayName: true, avatarUrl: true } } },
  })
  return blocks.map(block => block.blocked)
}
