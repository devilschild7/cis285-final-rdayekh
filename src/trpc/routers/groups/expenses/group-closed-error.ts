import { GroupClosedError } from '@/lib/api'
import { TRPCError } from '@trpc/server'

export function rethrowGroupClosedError(error: unknown): never {
  if (error instanceof GroupClosedError) {
    throw new TRPCError({
      code: 'PRECONDITION_FAILED',
      message: error.message,
    })
  }

  throw error
}
