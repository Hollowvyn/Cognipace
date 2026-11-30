import { displayEnumLabel } from '@/lib/i18n/enum-labels'
import { message as uiMessage } from '@/lib/i18n'
import { messageParts as uiMessageParts } from '@/lib/i18n/react'
import {
  msgCancel,
  msgChooseWhichFieldsToReplaceForSelectedProblems,
  msgCompanies,
  msgCompany71b211,
  msgDifficulty,
  msgEditSelectedMetadata,
  msgFree,
  msgNoCompaniesSelectedThisWillClearCompanies,
  msgNoTopicsSelectedThisWillClearTopics,
  msgPremium,
  msgReplaceCompanies,
  msgReplaceTopics,
  msgSetDifficulty,
  msgSetPremium,
  msgTopicb415e1,
  msgTopics,
  msgUpdateProblems,
} from '@/lib/i18n/messages'
import { useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { useModalFocus } from '@/components/ui/use-modal-focus'
import {
  problemDifficulties,
  type ProblemDifficulty,
} from '@/features/problems/domain'

import type {
  ProblemLibraryOptions,
  ProblemsBulkUpdateProblemsRequest,
} from '../../api/problems-contracts'

import { ProblemLabelInput } from '../form/problem-label-input'
import { normalizeProblemLabelList } from '../form/use-problem-form'

type BulkMetadataSet = ProblemsBulkUpdateProblemsRequest['set']

interface EnabledFields {
  companies: boolean
  difficulty: boolean
  premium: boolean
  topics: boolean
}

const defaultEnabledFields = {
  companies: false,
  difficulty: false,
  premium: false,
  topics: false,
} as const satisfies EnabledFields

export function ProblemBulkMetadataDialog({
  onCancel,
  onSubmit,
  options,
  pending,
  selectedCount,
}: {
  onCancel: () => void
  onSubmit: (set: BulkMetadataSet) => void
  options: ProblemLibraryOptions
  pending: boolean
  selectedCount: number
}) {
  const cancelButtonRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLElement>(null)
  const [enabledFields, setEnabledFields] =
    useState<EnabledFields>(defaultEnabledFields)
  const [companyLabels, setCompanyLabels] = useState<string[]>([])
  const [difficulty, setDifficulty] = useState<ProblemDifficulty>('unknown')
  const [isPremium, setIsPremium] = useState(false)
  const [topicLabels, setTopicLabels] = useState<string[]>([])
  const canSubmit = Object.values(enabledFields).some(Boolean)

  const handleKeyDown = useModalFocus({
    dialogRef,
    initialFocusRef: cancelButtonRef,
    onDismiss: onCancel,
    dismissDisabled: pending,
    fallbackFocus: () => {
      const heading = document.querySelector<HTMLElement>(
        'main h1, main h2, main h3',
      )
      if (heading) heading.tabIndex = -1
      return heading
    },
  })

  function setEnabled(field: keyof EnabledFields, enabled: boolean) {
    setEnabledFields((current) => ({ ...current, [field]: enabled }))
  }

  function submit() {
    const set: BulkMetadataSet = {}

    if (enabledFields.difficulty) {
      set.difficulty = difficulty
    }

    if (enabledFields.premium) {
      set.isPremium = isPremium
    }

    if (enabledFields.topics) {
      set.topicLabels = normalizeProblemLabelList(topicLabels)
    }

    if (enabledFields.companies) {
      set.companyLabels = normalizeProblemLabelList(companyLabels)
    }

    onSubmit(set)
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-background/75 p-4"
      onKeyDown={handleKeyDown}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          event.preventDefault()
          if (!pending) {
            onCancel()
          }
        }
      }}
    >
      <section
        aria-describedby="problem-bulk-metadata-description"
        aria-labelledby="problem-bulk-metadata-title"
        aria-modal="true"
        className="grid max-h-[min(42rem,calc(100vh-2rem))] w-full max-w-2xl gap-4 overflow-y-auto rounded-[var(--cp-panel-radius)] border border-border bg-card p-[var(--cp-panel-padding)] text-card-foreground shadow-surface"
        role="dialog"
        ref={dialogRef}
        tabIndex={-1}
      >
        <div className="grid gap-2">
          <h2
            className="m-0 text-[length:var(--cp-title-font-size)] font-bold leading-tight"
            id="problem-bulk-metadata-title"
          >
            {uiMessage(msgEditSelectedMetadata)}
          </h2>
          <p
            className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground"
            id="problem-bulk-metadata-description"
          >
            {uiMessageParts(msgChooseWhichFieldsToReplaceForSelectedProblems, {
              selectedCount: selectedCount,
            })}
          </p>
        </div>

        <div className="grid gap-4">
          <BulkFieldToggle
            checked={enabledFields.difficulty}
            label={uiMessage(msgSetDifficulty)}
            onChange={(checked) => setEnabled('difficulty', checked)}
          />
          <label className="grid gap-1">
            <span className="text-[length:var(--cp-badge-font-size)] font-bold uppercase text-muted-foreground">
              {uiMessage(msgDifficulty)}
            </span>
            <select
              className={bulkFieldClassName}
              disabled={!enabledFields.difficulty}
              onChange={(event) =>
                setDifficulty(event.target.value as ProblemDifficulty)
              }
              value={difficulty}
            >
              {problemDifficulties.map((option) => (
                <option key={option} value={option}>
                  {formatDifficulty(option)}
                </option>
              ))}
            </select>
          </label>

          <BulkFieldToggle
            checked={enabledFields.premium}
            label={uiMessage(msgSetPremium)}
            onChange={(checked) => setEnabled('premium', checked)}
          />
          <label className="grid gap-1">
            <span className="text-[length:var(--cp-badge-font-size)] font-bold uppercase text-muted-foreground">
              {uiMessage(msgPremium)}
            </span>
            <select
              className={bulkFieldClassName}
              disabled={!enabledFields.premium}
              onChange={(event) => setIsPremium(event.target.value === 'true')}
              value={String(isPremium)}
            >
              <option value="false">{uiMessage(msgFree)}</option>
              <option value="true">{uiMessage(msgPremium)}</option>
            </select>
          </label>

          <BulkFieldToggle
            checked={enabledFields.topics}
            label={uiMessage(msgReplaceTopics)}
            onChange={(checked) => setEnabled('topics', checked)}
          />
          {enabledFields.topics ? (
            <div className="grid gap-2">
              <ProblemLabelInput
                itemName={uiMessage(msgTopicb415e1)}
                label={uiMessage(msgTopics)}
                labels={topicLabels}
                onChange={setTopicLabels}
                options={options.topics}
              />
              {topicLabels.length === 0 ? (
                <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
                  {uiMessage(msgNoTopicsSelectedThisWillClearTopics)}
                </p>
              ) : null}
            </div>
          ) : null}

          <BulkFieldToggle
            checked={enabledFields.companies}
            label={uiMessage(msgReplaceCompanies)}
            onChange={(checked) => setEnabled('companies', checked)}
          />
          {enabledFields.companies ? (
            <div className="grid gap-2">
              <ProblemLabelInput
                itemName={uiMessage(msgCompany71b211)}
                label={uiMessage(msgCompanies)}
                labels={companyLabels}
                onChange={setCompanyLabels}
                options={options.companies}
              />
              {companyLabels.length === 0 ? (
                <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
                  {uiMessage(msgNoCompaniesSelectedThisWillClearCompanies)}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <Button
            disabled={pending}
            onClick={onCancel}
            ref={cancelButtonRef}
            size="sm"
            variant="ghost"
          >
            {uiMessage(msgCancel)}
          </Button>
          <Button disabled={!canSubmit || pending} onClick={submit} size="sm">
            {uiMessage(msgUpdateProblems)}
          </Button>
        </div>
      </section>
    </div>
  )
}

function BulkFieldToggle({
  checked,
  label,
  onChange,
}: {
  checked: boolean
  label: string
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="inline-flex w-fit items-center gap-2 text-[length:var(--cp-control-font-size)] font-semibold text-foreground">
      <input
        checked={checked}
        className="size-4 rounded-[var(--cp-radius-sm)] border border-border bg-background accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        onChange={(event) => onChange(event.currentTarget.checked)}
        type="checkbox"
      />
      {label}
    </label>
  )
}

const bulkFieldClassName =
  'h-[var(--cp-control-height-lg)] rounded-[var(--cp-control-radius)] border border-border bg-background px-3 text-[length:var(--cp-control-font-size)] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-60'

function formatDifficulty(difficulty: ProblemDifficulty) {
  return displayEnumLabel(difficulty)
}
