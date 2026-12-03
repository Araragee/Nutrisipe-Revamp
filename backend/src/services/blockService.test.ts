import { blockUser, listBlockedUsers, unblockUser, visibleUserFilter } from './blockService'
import { prisma } from '../lib/prisma'

jest.mock('../lib/prisma', () => ({
  prisma: {
    $transaction: jest.fn(),
    $queryRaw: jest.fn(),
    user: { update: jest.fn() },
    userBlock: { upsert: jest.fn(), deleteMany: jest.fn(), findMany: jest.fn() },
    follow: { deleteMany: jest.fn() },
  },
}))

describe('block service', () => {
  beforeEach(() => {
    jest.resetAllMocks()
    ;(prisma.$transaction as jest.Mock).mockImplementation(work => work(prisma))
    ;(prisma.$queryRaw as jest.Mock).mockResolvedValue([{ id: 'viewer' }, { id: 'other' }])
    ;(prisma.follow.deleteMany as jest.Mock).mockResolvedValue({ count: 0 })
  })

  it('rejects blocking yourself before writing', async () => {
    await expect(blockUser('viewer', 'viewer')).rejects.toMatchObject({ statusCode: 400 })
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  it('rejects a missing target before writing', async () => {
    ;(prisma.$queryRaw as jest.Mock).mockResolvedValue([{ id: 'viewer' }])
    await expect(blockUser('viewer', 'other')).rejects.toMatchObject({ statusCode: 404 })
    expect(prisma.userBlock.upsert).not.toHaveBeenCalled()
  })

  it('upserts the block and removes both follows with their counts in one transaction', async () => {
    ;(prisma.follow.deleteMany as jest.Mock).mockResolvedValue({ count: 1 })

    await blockUser('viewer', 'other')

    const pair = { blockerId: 'viewer', blockedId: 'other' }
    expect(prisma.$transaction).toHaveBeenCalledTimes(1)
    expect(prisma.userBlock.upsert).toHaveBeenCalledWith({
      where: { blockerId_blockedId: pair }, create: pair, update: {},
    })
    expect(prisma.follow.deleteMany).toHaveBeenNthCalledWith(1, { where: { followerId: 'viewer', followingId: 'other' } })
    expect(prisma.follow.deleteMany).toHaveBeenNthCalledWith(2, { where: { followerId: 'other', followingId: 'viewer' } })
    for (const id of ['viewer', 'other']) {
      expect(prisma.user.update).toHaveBeenCalledWith({ where: { id }, data: { followingCount: { decrement: 1 } } })
      expect(prisma.user.update).toHaveBeenCalledWith({ where: { id }, data: { followerCount: { decrement: 1 } } })
    }
  })

  it('leaves counters alone where a follow is already absent', async () => {
    ;(prisma.follow.deleteMany as jest.Mock).mockResolvedValueOnce({ count: 1 })
    await blockUser('viewer', 'other')
    expect(prisma.user.update).toHaveBeenCalledTimes(2)
    expect(prisma.user.update).toHaveBeenCalledWith({ where: { id: 'viewer' }, data: { followingCount: { decrement: 1 } } })
    expect(prisma.user.update).toHaveBeenCalledWith({ where: { id: 'other' }, data: { followerCount: { decrement: 1 } } })
  })

  it('unblocks only the requested direction', async () => {
    await unblockUser('viewer', 'other')
    expect(prisma.userBlock.deleteMany).toHaveBeenCalledWith({ where: { blockerId: 'viewer', blockedId: 'other' } })
  })

  it('lists outgoing blocks and selects the blocked users’ public fields', async () => {
    const blocked = { id: 'other', username: 'cook', displayName: 'Cook', avatarUrl: null }
    ;(prisma.userBlock.findMany as jest.Mock).mockResolvedValue([{ blocked }])
    await expect(listBlockedUsers('viewer')).resolves.toEqual([blocked])
    expect(prisma.userBlock.findMany).toHaveBeenCalledWith({
      where: { blockerId: 'viewer' },
      orderBy: { createdAt: 'desc' },
      select: { blocked: { select: { id: true, username: true, displayName: true, avatarUrl: true } } },
    })
  })

  it('filters users for blocks in either direction when a viewer is authenticated', () => {
    expect(visibleUserFilter('viewer')).toEqual({
      blocks: { none: { blockedId: 'viewer' } },
      blockedBy: { none: { blockerId: 'viewer' } },
    })
    expect(visibleUserFilter()).toEqual({})
  })
})
