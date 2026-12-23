import { message as uiMessage } from '@/lib/i18n'
import {
  msgCheckErasureStatus,
  msgEraseInstallationData,
  msgEraseInstallationDataedbb3c,
  msgErasureCouldNotFinishRetryErasureToCompleteThe,
  msgErasureStatusCouldNotBeChecked,
  msgInstallationErasureIsIncompleteRetryErasureToFinishThe,
  msgLocalInstallationDataErasedReopenCogniPaceToStartFresh,
  msgPermanentlyRemoveThisInstallationSStudyDataRecoveryCopies,
  msgRetryErasure,
  msgRetryInstallationErasure,
  msgThisRemovesActiveStudyDataAllLocalRecoveryCopies,
} from '@/lib/i18n/messages'

import { messageParts as uiMessageParts } from '@/lib/i18n/react'

import { useMutation, useQuery } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { InlineStatus } from '@/components/ui/inline-status'
import { Surface } from '@/components/ui/surface'
import { sendMessage } from '@/extension/runtime-client'
import { queryKeys } from '@/platform/query/query-keys'
import {
  installationErasedResultSchema,
  installationErasureStateSchema,
} from '../api/installation-erasure-contracts'
import { BackupConfirmationDialog } from './backup-restore-panel'

export function InstallationErasurePanel({
  disabled = false,
}: {
  disabled?: boolean
}) {
  const commandId = useRef<string | null>(null)
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState(false)
  const [complete, setComplete] = useState(false)
  const state = useQuery({
    queryKey: queryKeys.backup.installationErasure(),
    queryFn: async () =>
      installationErasureStateSchema.parse(
        await sendMessage('backup.getInstallationErasureState', {
          surface: 'dashboard',
        }),
      ),
  })
  const erasure = useMutation({
    mutationFn: async () => {
      commandId.current ??= crypto.randomUUID()
      return installationErasedResultSchema.parse(
        await sendMessage('backup.eraseInstallation', {
          surface: 'dashboard',
          commandId: commandId.current,
          confirmation: 'erase-installation',
        }),
      )
    },
    onSuccess: () => {
      setComplete(true)
      setOpen(false)
    },
    onError: () => {
      setFailed(true)
      void state.refetch()
    },
  })
  const pending = failed || state.data?.pending === true
  return (
    <Surface
      aria-labelledby="installation-erasure-title"
      className="grid gap-3"
    >
      <h3
        className="m-0 text-[length:var(--cp-title-font-size)] font-bold"
        id="installation-erasure-title"
      >
        {uiMessage(msgEraseInstallationData)}
      </h3>
      <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
        {uiMessage(
          msgPermanentlyRemoveThisInstallationSStudyDataRecoveryCopies,
        )}
      </p>
      {complete ? (
        <InlineStatus>
          {uiMessage(msgLocalInstallationDataErasedReopenCogniPaceToStartFresh)}
        </InlineStatus>
      ) : (
        <div>
          {pending ? (
            <InlineStatus tone="warning">
              {uiMessage(
                msgInstallationErasureIsIncompleteRetryErasureToFinishThe,
              )}
            </InlineStatus>
          ) : null}
          {state.isError ? (
            <p className="text-[length:var(--cp-copy-font-size)] text-muted-foreground">
              {uiMessageParts(msgErasureStatusCouldNotBeChecked, {
                button: (
                  <Button
                    onClick={() => {
                      void state.refetch()
                    }}
                    size="sm"
                    variant="outline"
                  >
                    {uiMessage(msgCheckErasureStatus)}
                  </Button>
                ),
              })}
            </p>
          ) : null}
          <Button
            disabled={(disabled && !pending) || erasure.isPending}
            onClick={() => setOpen(true)}
            size="sm"
            variant="destructive"
          >
            {pending
              ? uiMessage(msgRetryInstallationErasure)
              : uiMessage(msgEraseInstallationData)}
          </Button>
        </div>
      )}
      {open ? (
        <BackupConfirmationDialog
          title={uiMessage(msgEraseInstallationDataedbb3c)}
          description={uiMessage(
            msgThisRemovesActiveStudyDataAllLocalRecoveryCopies,
          )}
          confirmLabel={
            pending
              ? uiMessage(msgRetryErasure)
              : uiMessage(msgEraseInstallationData)
          }
          error={
            failed
              ? uiMessage(msgErasureCouldNotFinishRetryErasureToCompleteThe)
              : undefined
          }
          isPending={erasure.isPending}
          onCancel={() => {
            if (!erasure.isPending) setOpen(false)
          }}
          onConfirm={() => erasure.mutate()}
        />
      ) : null}
    </Surface>
  )
}
