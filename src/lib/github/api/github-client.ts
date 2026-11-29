import { createHttpClient, type HttpClient } from '@/platform/http'
import type { GitHubGistSummary } from './gist-contracts'
import { readRawGistSyncContent } from './gist-raw'

import {
  createGitHubGist,
  getGitHubGist,
  updateGitHubGistFile,
  validateGitHubToken,
} from './gist-requests'

export type BackupCapabilities = Readonly<{ verifiedFullBackup: boolean }>

// PATCH success is not a complete post-upload readback, including truncated files.
export const githubGistBackupCapabilities: BackupCapabilities = Object.freeze({
  verifiedFullBackup: false,
})

export interface GitHubGistClient {
  /** Trusted transport completion: complete readback must match these exact bytes.
   * The current Gist adapter deliberately does not implement this capability. */
  verifyCompleteBackup?: (gistId: string, content: string) => Promise<void>

  validateToken(): Promise<Awaited<ReturnType<typeof validateGitHubToken>>>
  getGist(gistId: string): Promise<Awaited<ReturnType<typeof getGitHubGist>>>
  readRawSyncContent?: (gist: GitHubGistSummary) => Promise<string>
  createSyncGist(
    content: string,
  ): Promise<Awaited<ReturnType<typeof createGitHubGist>>>
  updateSyncGist(
    gistId: string,
    content: string,
  ): Promise<Awaited<ReturnType<typeof updateGitHubGistFile>>>
}

export function createGitHubGistClient(input: {
  token: string
  httpClient?: HttpClient | undefined
  fetch?: typeof fetch | undefined
}): GitHubGistClient {
  const httpClient =
    input.httpClient ?? createHttpClient({ fetch: input.fetch })

  return {
    validateToken: () =>
      validateGitHubToken({ httpClient, token: input.token }),
    getGist: (gistId) =>
      getGitHubGist({ httpClient, token: input.token, gistId }),
    readRawSyncContent: (gist) =>
      readRawGistSyncContent(
        gist,
        input.fetch ?? globalThis.fetch.bind(globalThis),
      ),
    createSyncGist: (content) =>
      createGitHubGist({ httpClient, token: input.token, content }),
    updateSyncGist: (gistId, content) =>
      updateGitHubGistFile({ httpClient, token: input.token, gistId, content }),
  }
}
