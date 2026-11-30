import { displayNumber, displayList, message as uiMessage } from '@/lib/i18n'
import { messageParts as uiMessageParts } from '@/lib/i18n/react'
import {
  msgActiveFingerprint,
  msgActiveSnapshot,
  msgAnalytics,
  msgBytes,
  msgDashboardSmokeReport,
  msgFSRSRecovery,
  msgFail,
  msgFailedToRunDashboardSmokeChecks,
  msgGenerated,
  msgHeadroom,
  msgLiveProviderSmokeMayCallTheConfiguredProviderSecret,
  msgLoadingDashboardSmokeReport,
  msgMeasureStorageAndReadTimings,
  msgMs,
  msgP50MsP95Ms,
  msgPass,
  msgQueue,
  msgQuota,
  msgReadTimings,
  msgReadTimingsAreUnavailableInThisBrowserSession,
  msgRetry49ce3f,
  msgRunLiveGenAIProviderSmoke,
  msgSamplesMs,
  msgSequentialBackgroundServiceReadsOneWarmupAndFiveTimed,
  msgSkip,
  msgSmokeChecks,
  msgStorageCapacity,
  msgStorageUsageIsUnavailableInThisBrowserSession,
  msgTopicsRecovery,
  msgTotalLocalStorage,
  msgTracksRecovery,
  msgUnavailable,
  msgWarn,
} from '@/lib/i18n/messages'
import { RefreshCw } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { InlineStatus } from '@/components/ui/inline-status'
import { Surface } from '@/components/ui/surface'
import type { Tone } from '@/components/ui/types'

import type { DevSmokeReport } from '../api/dev-smoke-contracts'
import { useDevSmokeReport } from '../api/dev-smoke-api'

export function DevSmokeScreen() {
  const [runLiveGenAi, setRunLiveGenAi] = useState(false)
  const [includeCapacity, setIncludeCapacity] = useState(false)
  const query = useDevSmokeReport(runLiveGenAi, includeCapacity)

  return (
    <div className="flex min-w-0 flex-col gap-[var(--cp-surface-gap)]">
      <Surface className="grid gap-3">
        <label className="flex min-w-0 items-center gap-2 text-base font-semibold text-foreground">
          <input
            checked={runLiveGenAi}
            className="size-4 accent-primary"
            onChange={(event) => {
              setRunLiveGenAi(event.target.checked)
              if (event.target.checked) setIncludeCapacity(false)
            }}
            type="checkbox"
          />
          <span>{uiMessage(msgRunLiveGenAIProviderSmoke)}</span>
        </label>
        {runLiveGenAi ? (
          <InlineStatus tone="warning">
            {uiMessage(msgLiveProviderSmokeMayCallTheConfiguredProviderSecret)}
          </InlineStatus>
        ) : null}
        <label className="flex min-w-0 items-center gap-2 text-base font-semibold text-foreground">
          <input
            checked={includeCapacity}
            className="size-4 accent-primary"
            onChange={(event) => {
              setIncludeCapacity(event.target.checked)
              if (event.target.checked) setRunLiveGenAi(false)
            }}
            type="checkbox"
          />
          <span>{uiMessage(msgMeasureStorageAndReadTimings)}</span>
        </label>
      </Surface>

      {query.isPending ? <LoadingState /> : null}
      {query.isError ? (
        <ErrorState
          onRetry={() => {
            void query.refetch()
          }}
        />
      ) : null}
      {query.isSuccess && query.data ? <Report report={query.data} /> : null}
    </div>
  )
}

function LoadingState() {
  return (
    <Surface>
      <InlineStatus>{uiMessage(msgLoadingDashboardSmokeReport)}</InlineStatus>
    </Surface>
  )
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <Surface className="grid gap-3">
      <InlineStatus role="alert" tone="danger">
        {uiMessage(msgFailedToRunDashboardSmokeChecks)}
      </InlineStatus>
      <div>
        <Button onClick={onRetry} size="sm" variant="outline">
          {uiMessageParts(msgRetry49ce3f, {
            refreshCw: <RefreshCw aria-hidden="true" />,
          })}
        </Button>
      </div>
    </Surface>
  )
}

function Report({ report }: { report: DevSmokeReport }) {
  return (
    <Surface
      aria-label={uiMessage(msgDashboardSmokeReport)}
      className="grid gap-4"
      role="region"
    >
      <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-2">
        <h2 className="m-0 text-[length:var(--cp-title-font-size)] font-bold leading-tight text-foreground">
          {uiMessage(msgSmokeChecks)}
        </h2>
        <p className="m-0 text-base text-muted-foreground">
          {uiMessageParts(msgGenerated, { generatedAt: report.generatedAt })}
        </p>
      </div>

      <ul className="m-0 grid list-none gap-2 p-0">
        {report.checks.map((check) => {
          const status = statusPresentation[check.status]

          return (
            <li
              aria-label={`${check.label}: ${status.label}`}
              className="grid gap-2 rounded-[var(--cp-radius-md)] border border-border bg-muted/40 p-3"
              key={check.id}
            >
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                <span className="min-w-0 font-semibold text-foreground">
                  {check.label}
                </span>
                <span
                  className="rounded-full border border-[color:var(--cp-tone-border)] bg-[var(--cp-tone-bg)] px-2 py-1 text-xs font-bold uppercase leading-none text-[color:var(--cp-tone-fg)]"
                  data-cp-tone={status.tone}
                >
                  {status.label}
                </span>
              </div>
              <p className="m-0 text-base leading-snug text-muted-foreground">
                {sanitizeSmokeDetail(check.detail)}
              </p>
              {typeof check.latencyMs === 'number' ? (
                <p className="m-0 text-base font-semibold tabular-nums text-muted-foreground">
                  {uiMessageParts(msgMs, { latencyMs: check.latencyMs })}
                </p>
              ) : null}
            </li>
          )
        })}
      </ul>
      {report.capacity ? <CapacityReport capacity={report.capacity} /> : null}
      {report.readTimings ? (
        <ReadTimingsReport timings={report.readTimings} />
      ) : null}
    </Surface>
  )
}

function ReadTimingsReport({
  timings,
}: {
  timings: NonNullable<DevSmokeReport['readTimings']>
}) {
  if (timings.status === 'unavailable') {
    return (
      <section aria-label={uiMessage(msgReadTimings)}>
        <h3 className="font-semibold">{uiMessage(msgReadTimings)}</h3>
        <InlineStatus tone="warning">
          {uiMessage(msgReadTimingsAreUnavailableInThisBrowserSession)}
        </InlineStatus>
      </section>
    )
  }

  return (
    <section
      aria-label={uiMessage(msgReadTimings)}
      className="grid gap-2 text-base"
    >
      <h3 className="m-0 font-semibold">{uiMessage(msgReadTimings)}</h3>
      <p className="m-0 text-muted-foreground">
        {uiMessage(msgSequentialBackgroundServiceReadsOneWarmupAndFiveTimed)}
      </p>
      {(
        [
          [uiMessage(msgAnalytics), timings.analytics],
          [uiMessage(msgQueue), timings.queue],
        ] as const
      ).map(([label, operation]) => (
        <div className="grid gap-1" key={label}>
          <p className="m-0 font-semibold">
            {uiMessageParts(msgP50MsP95Ms, {
              label: label,
              toFixed: displayNumber(operation.p50Ms, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              }),
              toFixed2: displayNumber(operation.p95Ms, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              }),
            })}
          </p>
          <p className="m-0 tabular-nums text-muted-foreground">
            {uiMessageParts(msgSamplesMs, {
              join: displayList(
                operation.samplesMs.map((sample) =>
                  displayNumber(sample, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  }),
                ),
              ),
            })}
          </p>
        </div>
      ))}
    </section>
  )
}

function CapacityReport({
  capacity,
}: {
  capacity: NonNullable<DevSmokeReport['capacity']>
}) {
  if (capacity.status === 'unavailable') {
    return (
      <section aria-label={uiMessage(msgStorageCapacity)}>
        <h3 className="font-semibold">{uiMessage(msgStorageCapacity)}</h3>
        <InlineStatus tone="warning">
          {uiMessage(msgStorageUsageIsUnavailableInThisBrowserSession)}
        </InlineStatus>
      </section>
    )
  }

  const { storage } = capacity
  const rows = [
    [uiMessage(msgTotalLocalStorage), storage.totalBytes],
    [uiMessage(msgQuota), storage.quotaBytes],
    [uiMessage(msgHeadroom), storage.headroomBytes],
    [uiMessage(msgActiveSnapshot), storage.activeSnapshotBytes],
    [uiMessage(msgActiveFingerprint), storage.activeFingerprintBytes],
    [uiMessage(msgTopicsRecovery), storage.recoveryTopicsBytes],
    [uiMessage(msgTracksRecovery), storage.recoveryTracksBytes],
    [uiMessage(msgFSRSRecovery), storage.recoveryFsrsBytes],
  ] as const

  return (
    <section aria-label={uiMessage(msgStorageCapacity)} className="grid gap-2">
      <h3 className="m-0 font-semibold">{uiMessage(msgStorageCapacity)}</h3>
      <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 text-base">
        {rows.map(([label, bytes]) => (
          <div className="contents" key={label}>
            <dt>{label}</dt>
            <dd className="m-0 tabular-nums">
              {bytes === null
                ? uiMessage(msgUnavailable)
                : uiMessage(msgBytes, { toLocaleString: bytes })}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

const statusPresentation = {
  pass: { label: uiMessage(msgPass), tone: 'success' },
  warn: { label: uiMessage(msgWarn), tone: 'warning' },
  fail: { label: uiMessage(msgFail), tone: 'danger' },
  skip: { label: uiMessage(msgSkip), tone: 'neutral' },
} as const satisfies Record<
  DevSmokeReport['checks'][number]['status'],
  { label: string; tone: Tone }
>

function sanitizeSmokeDetail(detail: string) {
  return detail
    .replace(/\b(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, '$1[redacted]')
    .replace(/\b(sk-[A-Za-z0-9_-]{8,})\b/g, '[redacted]')
    .replace(
      /\b(api[_-]?key|token|secret)(\s*[:=]\s*)[^\s,;]+/gi,
      '$1$2[redacted]',
    )
}
