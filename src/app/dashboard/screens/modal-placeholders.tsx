import { message as uiMessage } from '@/lib/i18n'
import { msgPlaceholder } from '@/lib/i18n/messages'
import { RouteModal } from '@/app/dashboard/layout/route-modal'
import type { dashboardModalRouteMeta } from '@/app/dashboard/navigation/route-manifest'

export function ModalPlaceholder({
  content,
}: {
  content: (typeof dashboardModalRouteMeta)[keyof typeof dashboardModalRouteMeta]
}) {
  return (
    <RouteModal
      closeTo={content.closeTo}
      description={content.description}
      eyebrow={uiMessage(msgPlaceholder)}
      title={content.staticData.title}
    />
  )
}
