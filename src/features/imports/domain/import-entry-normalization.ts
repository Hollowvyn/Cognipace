import { message as uiMessage } from '@/lib/i18n'
import {
  msgALabelMustContainAUnicodeLetterOrNumber,
  msgAProblemSlugOrURLIsRequired,
  msgATrackRequiresAtLeastOneAcceptedGroup,
  msgAValidGroupSlugIsRequired,
  msgAValidTrackSlugIsRequired,
  msgExpectedABooleanOrNull,
  msgExpectedANonEmptyLabel,
  msgExpectedANonEmptyNormalizedLabelIdentity,
  msgExpectedAProblemSlugOrLeetCodeProblemURL,
  msgExpectedAStringOrNull,
  msgExpectedAValidLeetCodeProblemURL,
  msgExpectedAValidProblemSlug,
  msgExpectedAnArrayOfGroups,
  msgExpectedAnArrayOrNull,
  msgExpectedAnObjectForThisContentEntry,
  msgExpectedEasyMediumHardUnknownOrNull,
  msgTheSuppliedSlugAndURLIdentifyDifferentProblems,
  msgThisFieldIsNotPartOfTheCognipaceContent,
} from '@/lib/i18n/messages'
import { normalizeTopicLookupKey } from '@/features/problems/domain/topic-taxonomy'

import {
  normalizeCompanyImportKey,
  readImportSlug,
  readProblemIdentity,
  readProblemUrlIdentity,
} from './import-identity'

import type {
  GroupDraft,
  ImportDiagnostic,
  LabelDraft,
  ProblemDraft,
  TrackDraft,
} from './import-types'

const problemFields = new Set([
  'slug',
  'url',
  'title',
  'difficulty',
  'isPremium',
  'topics',
  'companies',
])
const trackFields = new Set(['slug', 'title', 'description', 'groups'])
const groupFields = new Set(['slug', 'title', 'problems'])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function fieldPath(path: string, field: string): string {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(field)
    ? path === '$'
      ? `$.${field}`
      : `${path}.${field}`
    : `${path}[${JSON.stringify(field)}]`
}

function arrayPath(path: string, index: number): string {
  return `${path}[${index}]`
}

function warn(
  diagnostics: ImportDiagnostic[],
  code: string,
  path: string,
  message: string,
) {
  diagnostics.push({ severity: 'warning', code, path, message })
}

function warnUnknownFields(
  value: Record<string, unknown>,
  allowed: Set<string>,
  path: string,
  diagnostics: ImportDiagnostic[],
) {
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) {
      warn(
        diagnostics,
        'unknown-field',
        fieldPath(path, key),
        uiMessage(msgThisFieldIsNotPartOfTheCognipaceContent),
      )
    }
  }
}

function invalidEntry(path: string, diagnostics: ImportDiagnostic[]) {
  warn(
    diagnostics,
    'invalid-entry',
    path,
    uiMessage(msgExpectedAnObjectForThisContentEntry),
  )
}

function readOptionalText(
  value: unknown,
  path: string,
  diagnostics: ImportDiagnostic[],
): string | null {
  if (value === undefined || value === null) return null
  if (typeof value !== 'string') {
    warn(
      diagnostics,
      'invalid-field',
      path,
      uiMessage(msgExpectedAStringOrNull),
    )
    return null
  }

  const text = value.trim()
  return text.length > 0 ? text : null
}

function readDifficulty(
  value: unknown,
  path: string,
  diagnostics: ImportDiagnostic[],
): ProblemDraft['difficulty'] {
  if (value === undefined || value === null) return null
  if (typeof value === 'string') {
    const difficulty = value.trim().toLowerCase()
    if (
      difficulty === 'easy' ||
      difficulty === 'medium' ||
      difficulty === 'hard' ||
      difficulty === 'unknown'
    ) {
      return difficulty
    }
  }

  warn(
    diagnostics,
    'invalid-difficulty',
    path,
    uiMessage(msgExpectedEasyMediumHardUnknownOrNull),
  )
  return null
}

function readPremium(
  value: unknown,
  path: string,
  diagnostics: ImportDiagnostic[],
): boolean | null {
  if (value === undefined || value === null) return null
  if (typeof value === 'boolean') return value
  warn(diagnostics, 'invalid-field', path, uiMessage(msgExpectedABooleanOrNull))
  return null
}

export function normalizeLabelEntries(
  value: unknown,
  path: string,
  diagnostics: ImportDiagnostic[],
  normalizeKey: (label: string) => string = normalizeTopicLookupKey,
): LabelDraft[] {
  if (value === undefined || value === null) return []
  if (!Array.isArray(value)) {
    warn(
      diagnostics,
      'invalid-field',
      path,
      uiMessage(msgExpectedAnArrayOrNull),
    )
    return []
  }

  const labels: LabelDraft[] = []
  const seen = new Set<string>()

  value.forEach((item: unknown, index: number) => {
    if (item === null) return
    const itemPath = arrayPath(path, index)
    if (typeof item !== 'string') {
      warn(
        diagnostics,
        'invalid-label',
        itemPath,
        uiMessage(msgExpectedAStringOrNull),
      )
      return
    }

    const label = item.trim().replace(/\s+/g, ' ')
    if (!label) {
      warn(
        diagnostics,
        'invalid-label',
        itemPath,
        uiMessage(msgExpectedANonEmptyLabel),
      )
      return
    }

    let lookupKey: string
    try {
      lookupKey = normalizeKey(label)
    } catch {
      warn(
        diagnostics,
        'invalid-label',
        itemPath,
        uiMessage(msgALabelMustContainAUnicodeLetterOrNumber),
      )
      return
    }
    if (!lookupKey) {
      warn(
        diagnostics,
        'invalid-label',
        itemPath,
        uiMessage(msgExpectedANonEmptyNormalizedLabelIdentity),
      )
      return
    }

    if (seen.has(lookupKey)) return
    seen.add(lookupKey)
    labels.push({ label, path: itemPath })
  })

  return labels
}

function problemIdentity(
  value: Record<string, unknown>,
  path: string,
  diagnostics: ImportDiagnostic[],
): string | null {
  const hasSlug = value.slug !== undefined && value.slug !== null
  const hasUrl = value.url !== undefined && value.url !== null
  const slug = hasSlug ? readImportSlug(value.slug) : null
  const url = hasUrl ? readProblemUrlIdentity(value.url) : null

  if (hasSlug && slug === null) {
    warn(
      diagnostics,
      'invalid-identity',
      fieldPath(path, 'slug'),
      uiMessage(msgExpectedAValidProblemSlug),
    )
    return null
  }
  if (hasUrl && url === null) {
    warn(
      diagnostics,
      'invalid-identity',
      fieldPath(path, 'url'),
      uiMessage(msgExpectedAValidLeetCodeProblemURL),
    )
    return null
  }
  if (slug !== null && url !== null && slug !== url) {
    warn(
      diagnostics,
      'identity-conflict',
      path,
      uiMessage(msgTheSuppliedSlugAndURLIdentifyDifferentProblems),
    )
    return null
  }

  const identity = slug ?? url
  if (identity === null) {
    warn(
      diagnostics,
      'invalid-identity',
      path,
      uiMessage(msgAProblemSlugOrURLIsRequired),
    )
  }
  return identity
}

export function normalizeProblemEntry(
  value: unknown,
  path: string,
  diagnostics: ImportDiagnostic[],
): ProblemDraft | null {
  if (typeof value === 'string') {
    const slug = readProblemIdentity(value)
    if (slug === null) {
      warn(
        diagnostics,
        'invalid-identity',
        path,
        uiMessage(msgExpectedAProblemSlugOrLeetCodeProblemURL),
      )
      return null
    }
    return {
      slug,
      path,
      title: null,
      difficulty: null,
      isPremium: null,
      topics: [],
      companies: [],
    }
  }

  if (!isRecord(value)) {
    invalidEntry(path, diagnostics)
    return null
  }

  warnUnknownFields(value, problemFields, path, diagnostics)
  const slug = problemIdentity(value, path, diagnostics)
  if (slug === null) return null

  return {
    slug,
    path,
    title: readOptionalText(value.title, fieldPath(path, 'title'), diagnostics),
    difficulty: readDifficulty(
      value.difficulty,
      fieldPath(path, 'difficulty'),
      diagnostics,
    ),
    isPremium: readPremium(
      value.isPremium,
      fieldPath(path, 'isPremium'),
      diagnostics,
    ),
    topics: normalizeLabelEntries(
      value.topics,
      fieldPath(path, 'topics'),
      diagnostics,
    ),
    companies: normalizeLabelEntries(
      value.companies,
      fieldPath(path, 'companies'),
      diagnostics,
      normalizeCompanyImportKey,
    ),
  }
}

export function normalizeGroupEntry(
  value: unknown,
  path: string,
  diagnostics: ImportDiagnostic[],
): GroupDraft | null {
  if (!isRecord(value)) {
    invalidEntry(path, diagnostics)
    return null
  }

  warnUnknownFields(value, groupFields, path, diagnostics)
  const slug = readImportSlug(value.slug)
  if (slug === null) {
    warn(
      diagnostics,
      'invalid-identity',
      fieldPath(path, 'slug'),
      uiMessage(msgAValidGroupSlugIsRequired),
    )
    return null
  }

  const problemsPath = fieldPath(path, 'problems')
  let problems: GroupDraft['problems'] = []
  if (value.problems !== undefined && value.problems !== null) {
    if (!Array.isArray(value.problems)) {
      warn(
        diagnostics,
        'invalid-field',
        problemsPath,
        uiMessage(msgExpectedAnArrayOrNull),
      )
      return null
    }

    problems = value.problems.flatMap((reference: unknown, index: number) => {
      const referencePath = arrayPath(problemsPath, index)
      if (typeof reference !== 'string') {
        warn(
          diagnostics,
          'invalid-reference',
          referencePath,
          uiMessage(msgExpectedAProblemSlugOrLeetCodeProblemURL),
        )
        return []
      }

      const problemSlug = readProblemIdentity(reference)
      if (problemSlug === null) {
        warn(
          diagnostics,
          'invalid-reference',
          referencePath,
          uiMessage(msgExpectedAProblemSlugOrLeetCodeProblemURL),
        )
        return []
      }

      return [{ slug: problemSlug, path: referencePath }]
    })

    if (value.problems.length > 0 && problems.length === 0) return null
  }

  return {
    slug,
    path,
    title: readOptionalText(value.title, fieldPath(path, 'title'), diagnostics),
    problems,
  }
}

export function normalizeTrackEntry(
  value: unknown,
  path: string,
  diagnostics: ImportDiagnostic[],
): TrackDraft | null {
  if (!isRecord(value)) {
    invalidEntry(path, diagnostics)
    return null
  }

  warnUnknownFields(value, trackFields, path, diagnostics)
  const slug = readImportSlug(value.slug)
  if (slug === null) {
    warn(
      diagnostics,
      'invalid-identity',
      fieldPath(path, 'slug'),
      uiMessage(msgAValidTrackSlugIsRequired),
    )
    return null
  }

  const groupsPath = fieldPath(path, 'groups')
  if (!Array.isArray(value.groups)) {
    warn(
      diagnostics,
      'invalid-field',
      groupsPath,
      uiMessage(msgExpectedAnArrayOfGroups),
    )
    return null
  }

  const groups = value.groups.flatMap((group: unknown, index: number) => {
    const normalized = normalizeGroupEntry(
      group,
      arrayPath(groupsPath, index),
      diagnostics,
    )
    return normalized === null ? [] : [normalized]
  })
  if (groups.length === 0) {
    warn(
      diagnostics,
      'no-valid-groups',
      groupsPath,
      uiMessage(msgATrackRequiresAtLeastOneAcceptedGroup),
    )
    return null
  }

  return {
    slug,
    path,
    title: readOptionalText(value.title, fieldPath(path, 'title'), diagnostics),
    description: readOptionalText(
      value.description,
      fieldPath(path, 'description'),
      diagnostics,
    ),
    groups,
  }
}
