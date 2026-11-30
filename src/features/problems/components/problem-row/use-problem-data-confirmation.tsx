import { msgClearProblemsData } from '@/lib/i18n/quantity-messages'
import { message as uiMessage } from '@/lib/i18n'
import {
  msgDeleteProblem,
  msgDeleteProblem32cf3b,
  msgDeleteProblems,
  msgDeleteSelectedProblems2aa10a,
  msgProblemActionFailed,
  msgResetProblem,
  msgResetProblem6d0279,
  msgResetSelectedProblemsed80ad,
  msgThisClearsNotesSubmissionHistorySavedAIPracticeHistory846329,
  msgThisPermanentlyDeletesSelectedProblemsTheirTrackPlacementsNotes,
  msgThisPermanentlyDeletesThisProblemItsTrackPlacementsNotes,
} from '@/lib/i18n/messages'
import { useRef, useState } from 'react'

import {
  useBulkDeleteProblems,
  useDeleteProblem,
  useResetProblemData,
} from '../../api/problems-api'
import { ProblemConfirmationDialog } from '../library/problem-confirmation-dialog'

type Intent = {
  kind: 'reset' | 'delete'
  problemSlugs: string[]
  bulk?: boolean
  onDurable?: () => void
}

// Owned by the screen: publication broadcasts may remove the originating row.
export function useProblemDataConfirmation() {
  const reset = useResetProblemData()
  const remove = useDeleteProblem()
  const bulkRemove = useBulkDeleteProblems()
  const [intent, setIntent] = useState<Intent | null>(null)
  const commandId = useRef<string | null>(null)
  const [savingPending, setSavingPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const pending = reset.isPending || remove.isPending || bulkRemove.isPending
  async function confirm() {
    if (!intent) return
    commandId.current ??= crypto.randomUUID()
    setError(null)
    try {
      const request = {
        surface: 'dashboard' as const,
        commandId: commandId.current,
        problemSlugs: intent.problemSlugs,
      }
      const result =
        intent.kind === 'reset'
          ? await reset.mutateAsync(request)
          : intent.bulk
            ? await bulkRemove.mutateAsync(request)
            : await remove.mutateAsync({
                surface: request.surface,
                commandId: request.commandId,
                problemSlug: intent.problemSlugs[0]!,
              })
      if (result.status !== 'durable' || result.syncMetadataPending) {
        setSavingPending(true)
        return
      }
      setSavingPending(false)
      setIntent(null)
      intent.onDurable?.()
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : uiMessage(msgProblemActionFailed),
      )
    }
  }
  const count = intent?.problemSlugs.length ?? 0
  const resetIntent = intent?.kind === 'reset'
  return {
    pending: pending || savingPending,
    begin(next: Intent) {
      if (intent) return
      commandId.current = null
      setError(null)
      setSavingPending(false)
      setIntent({ ...next, problemSlugs: [...next.problemSlugs] })
    },
    dialog: intent ? (
      <ProblemConfirmationDialog
        confirmLabel={
          resetIntent
            ? uiMessage(msgResetProblem)
            : intent.bulk
              ? uiMessage(msgDeleteProblems)
              : uiMessage(msgDeleteProblem)
        }
        title={
          intent.bulk
            ? resetIntent
              ? uiMessage(msgResetSelectedProblemsed80ad)
              : uiMessage(msgDeleteSelectedProblems2aa10a)
            : resetIntent
              ? uiMessage(msgResetProblem6d0279)
              : uiMessage(msgDeleteProblem32cf3b)
        }
        description={
          resetIntent
            ? intent.bulk
              ? uiMessage(msgClearProblemsData, { count })
              : uiMessage(
                  msgThisClearsNotesSubmissionHistorySavedAIPracticeHistory846329,
                )
            : intent.bulk
              ? uiMessage(
                  msgThisPermanentlyDeletesSelectedProblemsTheirTrackPlacementsNotes,
                  { count: count },
                )
              : uiMessage(
                  msgThisPermanentlyDeletesThisProblemItsTrackPlacementsNotes,
                )
        }
        onCancel={() => setIntent(null)}
        onConfirm={() => {
          void confirm()
        }}
        error={error}
        savingPending={savingPending}
        pending={pending}
      />
    ) : null,
  }
}
export type ProblemDataConfirmation = ReturnType<
  typeof useProblemDataConfirmation
>
