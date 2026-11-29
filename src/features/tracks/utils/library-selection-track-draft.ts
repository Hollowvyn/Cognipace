const DRAFT_STORAGE_KEY_PREFIX = 'cognipace:track-draft:'
const MAX_DRAFT_AGE_MS = 60 * 60 * 1000
const MAX_MEMORY_DRAFTS = 16
const memoryDrafts = new Map<string, LibrarySelectionTrackDraft>()
const temporaryDraftIds = new Set<string>()
const discardedDraftIds = new Set<string>()

export interface LibrarySelectionTrackDraft {
  createdAt: string
  id: string
  problemSlugs: string[]
  source: 'library-selection'
}

interface LibrarySelectionTrackDraftCreateOptions {
  id?: string
  now?: Date
  storage?: Storage
}

interface LibrarySelectionTrackDraftReadOptions {
  now?: Date
  storage?: Storage
}

interface LibrarySelectionTrackDraftStorageOptions {
  storage?: Storage
}

export function createLibrarySelectionTrackDraft(
  problemSlugs: readonly string[],
  options: LibrarySelectionTrackDraftCreateOptions = {},
): LibrarySelectionTrackDraft {
  const now = options.now ?? new Date()
  const draft: LibrarySelectionTrackDraft = {
    id: options.id ?? createDraftId(),
    source: 'library-selection',
    problemSlugs: dedupeProblemSlugs(problemSlugs),
    createdAt: now.toISOString(),
  }

  discardedDraftIds.delete(draft.id)
  rememberDraft(draft)
  try {
    getStorage(options.storage).setItem(
      getDraftStorageKey(draft.id),
      JSON.stringify(draft),
    )
    temporaryDraftIds.delete(draft.id)
  } catch {
    temporaryDraftIds.add(draft.id)
  }

  return draft
}

export function readLibrarySelectionTrackDraft(
  id: string | null | undefined,
  options: LibrarySelectionTrackDraftReadOptions = {},
): LibrarySelectionTrackDraft | null {
  if (!id || discardedDraftIds.has(id)) {
    return null
  }

  const key = getDraftStorageKey(id)
  try {
    const value = getStorage(options.storage).getItem(key)
    if (value === null) return readMemoryDraft(id, options.now)
    const draft: unknown = JSON.parse(value)
    if (!isLibrarySelectionTrackDraft(draft, id)) {
      clearLibrarySelectionTrackDraft(id, options)
      return null
    }

    if (!isCurrentDraft(draft, options.now)) {
      clearLibrarySelectionTrackDraft(id, options)
      return null
    }

    rememberDraft(draft)
    temporaryDraftIds.delete(id)
    return draft
  } catch {
    return readMemoryDraft(id, options.now)
  }
}

export function clearLibrarySelectionTrackDraft(
  id: string | null | undefined,
  options: LibrarySelectionTrackDraftStorageOptions = {},
) {
  if (!id) {
    return
  }

  memoryDrafts.delete(id)
  temporaryDraftIds.delete(id)
  discardedDraftIds.add(id)
  if (discardedDraftIds.size > MAX_MEMORY_DRAFTS * 2) {
    discardedDraftIds.delete(discardedDraftIds.values().next().value!)
  }
  try {
    getStorage(options.storage).removeItem(getDraftStorageKey(id))
  } catch {
    // A saved track must not be reported as failed because draft cleanup failed.
  }
}

export function isLibrarySelectionTrackDraftTemporary(id: string) {
  return temporaryDraftIds.has(id)
}

function rememberDraft(draft: LibrarySelectionTrackDraft) {
  memoryDrafts.set(draft.id, draft)
  while (memoryDrafts.size > MAX_MEMORY_DRAFTS) {
    const oldestId = memoryDrafts.keys().next().value!
    memoryDrafts.delete(oldestId)
    temporaryDraftIds.delete(oldestId)
  }
}

function readMemoryDraft(id: string, now?: Date) {
  const draft = memoryDrafts.get(id)
  if (!draft || !isCurrentDraft(draft, now)) {
    memoryDrafts.delete(id)
    temporaryDraftIds.delete(id)
    return null
  }
  temporaryDraftIds.add(id)
  return draft
}

function isCurrentDraft(draft: LibrarySelectionTrackDraft, now = new Date()) {
  const createdAt = Date.parse(draft.createdAt)
  return (
    !Number.isNaN(createdAt) &&
    new Date(createdAt).toISOString() === draft.createdAt &&
    createdAt <= now.getTime() &&
    now.getTime() - createdAt <= MAX_DRAFT_AGE_MS
  )
}

function createDraftId() {
  const randomSuffix = Math.random().toString(36).slice(2, 10)

  return (
    globalThis.crypto?.randomUUID?.() ?? `draft-${Date.now()}-${randomSuffix}`
  )
}

function dedupeProblemSlugs(problemSlugs: readonly string[]) {
  return [...new Set(problemSlugs.filter((slug) => slug.length > 0))]
}

function getDraftStorageKey(id: string) {
  return `${DRAFT_STORAGE_KEY_PREFIX}${id}`
}

function getStorage(storage?: Storage) {
  return storage ?? globalThis.sessionStorage
}

function isLibrarySelectionTrackDraft(
  draft: unknown,
  expectedId: string,
): draft is LibrarySelectionTrackDraft {
  if (typeof draft !== 'object' || draft === null) {
    return false
  }

  const value = draft as Partial<LibrarySelectionTrackDraft>

  return (
    value.id === expectedId &&
    value.source === 'library-selection' &&
    typeof value.createdAt === 'string' &&
    Array.isArray(value.problemSlugs) &&
    value.problemSlugs.length > 0 &&
    value.problemSlugs.every(
      (slug) => typeof slug === 'string' && slug.length > 0,
    )
  )
}
