import { message as uiMessage } from '@/lib/i18n'
import { messageParts as uiMessageParts } from '@/lib/i18n/react'
import {
  msgClearLocalData,
  msgClearLocalData46c00f,
  msgResetActiveStudyDataToDefaultsThisRecoverableReset,
} from '@/lib/i18n/messages'
import { Trash2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { InlineStatus } from '@/components/ui/inline-status'
import { Surface } from '@/components/ui/surface'

interface ResetLocalDataPanelProps {
  error: string | null
  isResetting: boolean
  isReplacementPending: boolean
  onOpenResetDialog: () => void
  status: string | null
}

export function ResetLocalDataPanel({
  error,
  isResetting,
  isReplacementPending,
  onOpenResetDialog,
  status,
}: ResetLocalDataPanelProps) {
  return (
    <Surface aria-labelledby="reset-local-data-title" className="grid gap-4">
      <header className="grid gap-1">
        <h3
          className="m-0 text-[length:var(--cp-title-font-size)] font-bold leading-tight"
          id="reset-local-data-title"
        >
          {uiMessage(msgClearLocalData)}
        </h3>
        <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
          {uiMessage(msgResetActiveStudyDataToDefaultsThisRecoverableReset)}
        </p>
      </header>

      {error ? (
        <InlineStatus role="alert" tone="danger">
          {error}
        </InlineStatus>
      ) : null}
      {status ? <InlineStatus>{status}</InlineStatus> : null}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          disabled={isResetting || isReplacementPending}
          onClick={onOpenResetDialog}
          size="sm"
          variant="destructive"
        >
          {uiMessageParts(msgClearLocalData46c00f, {
            trash2: <Trash2 aria-hidden="true" />,
          })}
        </Button>
      </div>
    </Surface>
  )
}
