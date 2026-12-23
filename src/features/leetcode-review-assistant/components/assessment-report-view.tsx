import { message as uiMessage } from '@/lib/i18n'
import {
  msgAIGeneratedUntested,
  msgApproach,
  msgAssumptions,
  msgAuxiliarySpace,
  msgChanges,
  msgCodeStyle,
  msgComplexity,
  msgConsider,
  msgCopied,
  msgCopyCode,
  msgCopyFailedSelectTheCodeAndCopyIt,
  msgCurrent,
  msgCurrentComplexity,
  msgEfficiency,
  msgExcellent,
  msgGood,
  msgNeedsImprovement,
  msgAssessmentScoreBadge,
  msgScoreOutOfMaximum,
  msgKeyIdea,
  msgNoSuggestionsProvided,
  msgReadability,
  msgScore,
  msgStructure,
  msgSuggested,
  msgSuggestedComplexity,
  msgSuggestedImplementation,
  msgSuggestions,
  msgTime,
  msgUnavailable,
} from '@/lib/i18n/messages'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/utils/cn'
import type { CodeFeedbackReport } from '../domain/code-feedback-schema'
import type { SuggestedImplementation as SuggestedImplementationValue } from '../domain/code-implementation-schema'

const focus =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
const button =
  'rounded-md border border-border px-2 py-1 text-xs font-semibold hover:bg-muted'
const text = 'min-w-0 break-words'

function scoreLabel(score: number | null) {
  return score === null
    ? uiMessage(msgUnavailable)
    : uiMessage(msgScoreOutOfMaximum, { score, maximum: 5 })
}

const qualityMessages = {
  Excellent: msgExcellent,
  Good: msgGood,
  'Needs improvement': msgNeedsImprovement,
  Unavailable: msgUnavailable,
} satisfies Record<CodeFeedbackReport['codeStyle']['readability'], string>

export function AssessmentReportView({
  report,
  suggestedImplementation,
}: {
  report: CodeFeedbackReport
  suggestedImplementation?: ReactNode
}) {
  return (
    <div className="grid min-w-0 gap-3 break-words">
      <p dir="auto" className={cn(text, 'text-foreground')}>
        {report.summary}
      </p>
      <div className="flex min-w-0 flex-wrap gap-1.5">
        {(
          [
            [uiMessage(msgApproach), report.approach.score],
            [uiMessage(msgEfficiency), report.efficiency.score],
            [uiMessage(msgCodeStyle), report.codeStyle.score],
          ] as const
        ).map(([label, score]) => (
          <span
            className="min-w-0 break-words rounded-md border border-border bg-muted px-2 py-1 text-xs font-semibold"
            key={label}
          >
            {uiMessage(msgAssessmentScoreBadge, {
              label,
              score: scoreLabel(score),
            })}
          </span>
        ))}
      </div>
      <div className="grid min-w-0 gap-2 break-words">
        <Disclosure title={uiMessage(msgApproach)}>
          <ScoreRationale
            score={report.approach.score}
            rationale={report.approach.rationale}
          />
          <DetailRow label={uiMessage(msgCurrent)}>
            {report.approach.current.join(' / ')}
          </DetailRow>
          <DetailRow label={uiMessage(msgSuggested)}>
            {report.approach.suggested.join(' / ')}
          </DetailRow>
          <DetailRow label={uiMessage(msgKeyIdea)}>
            {report.approach.keyIdea}
          </DetailRow>
          {report.approach.consider !== null ? (
            <DetailRow label={uiMessage(msgConsider)}>
              {report.approach.consider}
            </DetailRow>
          ) : null}
        </Disclosure>
        <Disclosure title={uiMessage(msgEfficiency)}>
          <ScoreRationale
            score={report.efficiency.score}
            rationale={report.efficiency.rationale}
          />
          <ComplexitySection
            title={uiMessage(msgCurrentComplexity)}
            complexity={report.efficiency.current}
          />
          <ComplexitySection
            title={uiMessage(msgSuggestedComplexity)}
            complexity={report.efficiency.suggested}
            timeComparison={report.efficiency.timeComparison}
            spaceComparison={report.efficiency.spaceComparison}
          />
          <DetailRow label={uiMessage(msgSuggestions)}>
            <Suggestions items={report.efficiency.suggestions} />
          </DetailRow>
        </Disclosure>
        <Disclosure title={uiMessage(msgCodeStyle)}>
          <ScoreRationale
            score={report.codeStyle.score}
            rationale={report.codeStyle.rationale}
          />
          <DetailRow label={uiMessage(msgReadability)}>
            {uiMessage(qualityMessages[report.codeStyle.readability])}
          </DetailRow>
          <DetailRow label={uiMessage(msgStructure)}>
            {uiMessage(qualityMessages[report.codeStyle.structure])}
          </DetailRow>
          <DetailRow label={uiMessage(msgSuggestions)}>
            <Suggestions items={report.codeStyle.suggestions} />
          </DetailRow>
        </Disclosure>
        {suggestedImplementation != null ? (
          <Disclosure title={uiMessage(msgSuggestedImplementation)}>
            {suggestedImplementation}
          </Disclosure>
        ) : null}
      </div>
    </div>
  )
}

function Disclosure({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <details className="min-w-0 break-words rounded-md border border-border">
      <summary
        tabIndex={0}
        className={cn(
          'min-w-0 cursor-pointer break-words rounded-md px-2 py-2 font-semibold text-foreground hover:bg-muted',
          focus,
        )}
      >
        {title}
      </summary>
      <div className="grid min-w-0 gap-2 break-words border-t border-border p-2">
        {children}
      </div>
    </details>
  )
}

function DetailRow({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <div className="grid min-w-0 grid-cols-[6rem_minmax(0,1fr)] gap-2 break-words">
      <div className={cn(text, 'text-muted-foreground')}>{label}</div>
      <div className={cn(text, 'text-foreground')}>{children}</div>
    </div>
  )
}

function ScoreRationale({
  score,
  rationale,
}: {
  score: number | null
  rationale: string
}) {
  return (
    <>
      <DetailRow label={uiMessage(msgScore)}>{scoreLabel(score)}</DetailRow>
      <p dir="auto" className={cn(text, 'text-foreground')}>
        {rationale}
      </p>
    </>
  )
}

function Suggestions({ items }: { items: readonly string[] }) {
  return items.length === 0 ? (
    <span className={text}>{uiMessage(msgNoSuggestionsProvided)}</span>
  ) : (
    <TextList items={items} />
  )
}

function TextList({ items }: { items: readonly string[] }) {
  return (
    <ul className="grid min-w-0 gap-1 break-words">
      {items.map((item, index) => (
        <li
          dir="auto"
          className="min-w-0 list-inside list-disc break-words"
          key={index}
        >
          {item}
        </li>
      ))}
    </ul>
  )
}

type Comparison = CodeFeedbackReport['efficiency']['timeComparison']
function comparisonClass(comparison?: Comparison) {
  if (comparison === 'better') return 'text-[color:var(--cp-tone-success-fg)]'
  if (comparison === 'worse') return 'text-[color:var(--cp-tone-warning-fg)]'
  return comparison === 'unknown' ? 'text-muted-foreground' : 'text-foreground'
}

function ComplexitySection({
  title,
  complexity,
  timeComparison,
  spaceComparison,
}: {
  title: string
  complexity: CodeFeedbackReport['efficiency']['current']
  timeComparison?: Comparison
  spaceComparison?: Comparison
}) {
  return (
    <div className="grid min-w-0 gap-1.5 break-words">
      <h4 className={cn(text, 'font-semibold text-muted-foreground')}>
        {title}
      </h4>
      {complexity === null ? (
        <p dir="auto" className={cn(text, 'text-muted-foreground')}>
          {uiMessage(msgUnavailable)}
        </p>
      ) : (
        <>
          <DetailRow label={uiMessage(msgTime)}>
            <span className={cn(text, comparisonClass(timeComparison))}>
              {complexity.time}
            </span>
          </DetailRow>
          <DetailRow label={uiMessage(msgAuxiliarySpace)}>
            <span className={cn(text, comparisonClass(spaceComparison))}>
              {complexity.space}
            </span>
          </DetailRow>
          {complexity.assumptions.length > 0 ? (
            <DetailRow label={uiMessage(msgAssumptions)}>
              <TextList items={complexity.assumptions} />
            </DetailRow>
          ) : null}
        </>
      )}
    </div>
  )
}

export function SuggestedImplementationView({
  implementation,
}: {
  implementation: SuggestedImplementationValue
}) {
  const mounted = useRef(true)
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null)
  const [isCopying, setIsCopying] = useState(false)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  async function copyCode() {
    setCopyFeedback(null)
    setIsCopying(true)
    try {
      await navigator.clipboard.writeText(implementation.code)
      if (mounted.current) setCopyFeedback(uiMessage(msgCopied))
    } catch {
      if (mounted.current)
        setCopyFeedback(uiMessage(msgCopyFailedSelectTheCodeAndCopyIt))
    } finally {
      if (mounted.current) setIsCopying(false)
    }
  }

  return (
    <div className="grid min-w-0 gap-2 break-words">
      <p dir="auto" className={cn(text, 'text-muted-foreground')}>
        {uiMessage(msgAIGeneratedUntested)}
      </p>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <span className={cn(text, 'font-mono text-muted-foreground')}>
          {implementation.language}
        </span>
        <button
          className={cn(button, focus)}
          disabled={isCopying}
          onClick={() => void copyCode()}
          type="button"
        >
          {uiMessage(msgCopyCode)}
        </button>
      </div>
      {copyFeedback !== null ? (
        <p
          dir="auto"
          className={cn(text, 'text-muted-foreground')}
          role="status"
        >
          {copyFeedback}
        </p>
      ) : null}
      <pre className="min-w-0 max-w-full overflow-x-auto rounded-md bg-muted p-2 font-mono text-xs leading-relaxed">
        <code>{implementation.code}</code>
      </pre>
      <DetailRow label={uiMessage(msgChanges)}>
        <Suggestions items={implementation.changes} />
      </DetailRow>
      <ComplexitySection
        title={uiMessage(msgComplexity)}
        complexity={implementation.complexity}
      />
      {implementation.assumptions.length > 0 ? (
        <DetailRow label={uiMessage(msgAssumptions)}>
          <TextList items={implementation.assumptions} />
        </DetailRow>
      ) : null}
    </div>
  )
}
