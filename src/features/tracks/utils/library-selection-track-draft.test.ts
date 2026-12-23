import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  clearLibrarySelectionTrackDraft,
  createLibrarySelectionTrackDraft,
  readLibrarySelectionTrackDraft,
} from './library-selection-track-draft'

describe('library selection track draft', () => {
  afterEach(() => vi.restoreAllMocks())

  it('preserves a selection when storage writes or reads fail', () => {
    const storage = new MemoryStorage()
    vi.spyOn(storage, 'setItem').mockImplementation(() => {
      throw new Error('quota')
    })
    const draft = createLibrarySelectionTrackDraft(['two-sum'], {
      id: 'storage-failure',
      storage,
    })
    vi.spyOn(storage, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(readLibrarySelectionTrackDraft(draft.id, { storage })).toEqual(draft)
    vi.spyOn(storage, 'removeItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(() =>
      clearLibrarySelectionTrackDraft(draft.id, { storage }),
    ).not.toThrow()
    expect(readLibrarySelectionTrackDraft(draft.id, { storage })).toBeNull()
  })

  it('handles a throwing sessionStorage getter without losing the selection', () => {
    vi.spyOn(globalThis, 'sessionStorage', 'get').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    const draft = createLibrarySelectionTrackDraft(['binary-search'], {
      id: 'accessor-failure',
    })
    expect(readLibrarySelectionTrackDraft(draft.id)).toEqual(draft)
    expect(() => clearLibrarySelectionTrackDraft(draft.id)).not.toThrow()
  })

  it('does not resurrect a completed draft when stored-copy cleanup fails', () => {
    const storage = new MemoryStorage()
    const draft = createLibrarySelectionTrackDraft(['two-sum'], {
      id: 'uncleared-copy',
      storage,
    })
    vi.spyOn(storage, 'removeItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    clearLibrarySelectionTrackDraft(draft.id, { storage })
    expect(storage.getItem(`cognipace:track-draft:${draft.id}`)).not.toBeNull()
    expect(readLibrarySelectionTrackDraft(draft.id, { storage })).toBeNull()
  })

  it('bounds temporary selections when browser storage remains unavailable', () => {
    const storage = new MemoryStorage()
    vi.spyOn(storage, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    for (let index = 0; index < 20; index += 1) {
      createLibrarySelectionTrackDraft(['two-sum'], {
        id: `temporary-${index}`,
        storage,
      })
    }
    expect(
      readLibrarySelectionTrackDraft('temporary-0', { storage }),
    ).toBeNull()
    expect(
      readLibrarySelectionTrackDraft('temporary-19', { storage })?.problemSlugs,
    ).toEqual(['two-sum'])
  })

  it('returns a recoverable missing state when an unreadable draft has no in-memory copy', () => {
    const storage = new MemoryStorage()
    vi.spyOn(storage, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(
      readLibrarySelectionTrackDraft('unavailable-draft', { storage }),
    ).toBeNull()
    vi.spyOn(storage, 'getItem').mockRestore()
    storage.setItem('cognipace:track-draft:invalid-unremovable', '{')
    vi.spyOn(storage, 'removeItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(
      readLibrarySelectionTrackDraft('invalid-unremovable', { storage }),
    ).toBeNull()
  })

  it('stores and reads selected problem slugs by draft id', () => {
    const storage = new MemoryStorage()
    const problemSlugs = ['two-sum', 'two-sum', 'binary-search'] as const
    const draft = createLibrarySelectionTrackDraft(problemSlugs, {
      id: 'draft-1',
      now: new Date('2026-05-24T12:00:00.000Z'),
      storage,
    })

    expect(draft).toEqual({
      id: 'draft-1',
      source: 'library-selection',
      problemSlugs: ['two-sum', 'binary-search'],
      createdAt: '2026-05-24T12:00:00.000Z',
    })
    expect(
      readLibrarySelectionTrackDraft('draft-1', {
        now: new Date('2026-05-24T12:10:00.000Z'),
        storage,
      }),
    ).toEqual(draft)
  })

  it('rejects missing, malformed, empty, and expired drafts', () => {
    const storage = new MemoryStorage()

    expect(readLibrarySelectionTrackDraft(null, { storage })).toBeNull()
    expect(readLibrarySelectionTrackDraft('missing', { storage })).toBeNull()

    storage.setItem('cognipace:track-draft:bad-json', '{')
    expect(readLibrarySelectionTrackDraft('bad-json', { storage })).toBeNull()

    storage.setItem(
      'cognipace:track-draft:wrong-shape',
      JSON.stringify({
        id: 'wrong-shape',
        source: 'library-selection',
        problemSlugs: 'two-sum',
        createdAt: '2026-05-24T12:00:00.000Z',
      }),
    )
    expect(
      readLibrarySelectionTrackDraft('wrong-shape', { storage }),
    ).toBeNull()
    expect(storage.getItem('cognipace:track-draft:wrong-shape')).toBeNull()

    storage.setItem(
      'cognipace:track-draft:empty',
      JSON.stringify({
        id: 'empty',
        source: 'library-selection',
        problemSlugs: [],
        createdAt: '2026-05-24T12:00:00.000Z',
      }),
    )
    expect(readLibrarySelectionTrackDraft('empty', { storage })).toBeNull()

    storage.setItem(
      'cognipace:track-draft:invalid-created-at',
      JSON.stringify({
        id: 'invalid-created-at',
        source: 'library-selection',
        problemSlugs: ['two-sum'],
        createdAt: 'not-a-date',
      }),
    )
    expect(
      readLibrarySelectionTrackDraft('invalid-created-at', { storage }),
    ).toBeNull()
    expect(
      storage.getItem('cognipace:track-draft:invalid-created-at'),
    ).toBeNull()

    storage.setItem(
      'cognipace:track-draft:impossible-created-at',
      JSON.stringify({
        id: 'impossible-created-at',
        source: 'library-selection',
        problemSlugs: ['two-sum'],
        createdAt: '2026-02-31T12:00:00.000Z',
      }),
    )
    expect(
      readLibrarySelectionTrackDraft('impossible-created-at', { storage }),
    ).toBeNull()
    expect(
      storage.getItem('cognipace:track-draft:impossible-created-at'),
    ).toBeNull()

    const expired = createLibrarySelectionTrackDraft(['two-sum'], {
      id: 'expired',
      now: new Date('2026-05-24T12:00:00.000Z'),
      storage,
    })
    expect(expired.id).toBe('expired')
    expect(
      readLibrarySelectionTrackDraft('expired', {
        now: new Date('2026-05-24T13:01:00.000Z'),
        storage,
      }),
    ).toBeNull()
  })

  it('clears drafts by id', () => {
    const storage = new MemoryStorage()
    const draft = createLibrarySelectionTrackDraft(['two-sum'], {
      id: 'draft-1',
      now: new Date('2026-05-24T12:00:00.000Z'),
      storage,
    })

    expect(() =>
      clearLibrarySelectionTrackDraft(null, { storage }),
    ).not.toThrow()
    expect(() =>
      clearLibrarySelectionTrackDraft(undefined, { storage }),
    ).not.toThrow()
    expect(
      readLibrarySelectionTrackDraft('draft-1', {
        now: new Date('2026-05-24T12:10:00.000Z'),
        storage,
      }),
    ).toEqual(draft)

    clearLibrarySelectionTrackDraft('draft-1', { storage })

    expect(readLibrarySelectionTrackDraft('draft-1', { storage })).toBeNull()
  })
})

class MemoryStorage implements Storage {
  private readonly values = new Map<string, string>()

  get length() {
    return this.values.size
  }

  clear() {
    this.values.clear()
  }

  getItem(key: string) {
    return this.values.get(key) ?? null
  }

  key(index: number) {
    return [...this.values.keys()][index] ?? null
  }

  removeItem(key: string) {
    this.values.delete(key)
  }

  setItem(key: string, value: string) {
    this.values.set(key, value)
  }
}
