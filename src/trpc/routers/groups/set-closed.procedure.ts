import { getGroup, setGroupClosed } from '@/lib/api'
import { baseProcedure } from '@/trpc/init'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

export const setGroupClosedProcedure = baseProcedure
  .input(
    z.object({
      groupId: z.string().min(1).max(64),
      isClosed: z.boolean(),
    }),
  )
  .mutation(async ({ input: { groupId, isClosed } }) => {
    const group = await getGroup(groupId)
    if (!group) {
      throw new TRPCError({
        code: 'NOT_FOUND',
        message: 'Group not found',
      })
    }

    return setGroupClosed(groupId, isClosed)
  })
