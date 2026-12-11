'use client'

import { GroupTabs } from '@/app/groups/[groupId]/group-tabs'
import { ShareButton } from '@/app/groups/[groupId]/share-button'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/components/ui/use-toast'
import { trpc } from '@/trpc/client'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { useCurrentGroup } from './current-group-context'

export const GroupHeader = () => {
  const { isLoading, groupId, group } = useCurrentGroup()
  const t = useTranslations('GroupClosure')
  const { toast } = useToast()
  const utils = trpc.useUtils()
  const { mutateAsync, isPending } = trpc.groups.setClosed.useMutation()

  const toggleClosed = async () => {
    if (!group) return

    try {
      await mutateAsync({ groupId, isClosed: !group.isClosed })
      await utils.groups.get.invalidate({ groupId })
    } catch {
      toast({
        description: t('updateError'),
        variant: 'destructive',
      })
    }
  }

  return (
    <div className="flex flex-col justify-between gap-3">
      <h1 className="font-bold text-2xl">
        <Link href={`/groups/${groupId}`}>
          {isLoading ? (
            <Skeleton className="mt-1.5 mb-1.5 h-5 w-32" />
          ) : (
            <div className="flex">{group.name}</div>
          )}
        </Link>
      </h1>

      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <GroupTabs groupId={groupId} />
        {group && (
          <div className="flex shrink-0 justify-end gap-2">
            <Button
              variant={group.isClosed ? 'default' : 'outline'}
              onClick={toggleClosed}
              disabled={isPending}
            >
              {t(group.isClosed ? 'reopenButton' : 'closeButton')}
            </Button>
            <ShareButton group={group} />
          </div>
        )}
      </div>
    </div>
  )
}
