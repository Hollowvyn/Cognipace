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
        Erase installation data
      </h3>
      <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
        Permanently remove this installation's study data, recovery copies,
        saved credentials and connection metadata. Remote copies and downloaded
        backups are unaffected. CogniPace returns to its default catalog.
      </p>
      {complete ? (
        <InlineStatus>
          Local installation data erased. Reopen CogniPace to start fresh.
        </InlineStatus>
      ) : (
        <div>
          {pending ? (
            <InlineStatus tone="warning">
              Installation erasure is incomplete. Retry erasure to finish the
              accepted local deletion.
            </InlineStatus>
          ) : null}
          {state.isError ? (
            <p className="text-[length:var(--cp-copy-font-size)] text-muted-foreground">
              Erasure status could not be checked.{' '}
              <Button
                onClick={() => {
                  void state.refetch()
                }}
                size="sm"
                variant="outline"
              >
                Check erasure status
              </Button>
            </p>
          ) : null}
          <Button
            disabled={(disabled && !pending) || erasure.isPending}
            onClick={() => setOpen(true)}
            size="sm"
            variant="destructive"
          >
            {pending ? 'Retry installation erasure' : 'Erase installation data'}
          </Button>
        </div>
      )}
      {open ? (
        <BackupConfirmationDialog
          title="Erase installation data?"
          description="This removes active study data, all local recovery copies, notes, submission code, saved AI, saved credentials, connection metadata and drafts. CogniPace returns to its default catalog and reloads its pages. Remote Drive, Gist and provider copies and downloaded backups are unaffected. This local deletion cannot be undone from recovery."
          confirmLabel={pending ? 'Retry erasure' : 'Erase installation data'}
          error={
            failed
              ? 'Erasure could not finish. Retry erasure to complete the accepted local deletion.'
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
