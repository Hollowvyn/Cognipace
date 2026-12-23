import { message as uiMessage } from '@/lib/i18n'
import {
  msgChromeIsUsingADifferentGoogleAccountForDrive,
  msgReconnectGoogleDriveToContinue,
} from '@/lib/i18n/messages'
import { DriveClientError } from '@/platform/google/drive-client'
import {
  forgetDriveAccessToken,
  readDriveAccessToken,
} from '@/platform/google/drive-permissions'

type DriveAuthCode = 'reconnect-required' | 'account-changed'

export class DriveAuthError extends Error {
  constructor(readonly code: DriveAuthCode) {
    super(
      code === 'account-changed'
        ? uiMessage(msgChromeIsUsingADifferentGoogleAccountForDrive)
        : uiMessage(msgReconnectGoogleDriveToContinue),
    )
    this.name = 'DriveAuthError'
  }
}

export function createDriveAuth<
  Client extends { getAccountId(): Promise<string> },
>({
  createClient,
  readToken = readDriveAccessToken,
  forgetToken = forgetDriveAccessToken,
}: {
  createClient: (token: string) => Client
  readToken?: () => Promise<string | null>
  forgetToken?: (token: string) => Promise<void>
}) {
  return async (expectedAccountId?: string) => {
    const token = await readToken()
    if (!token) throw new DriveAuthError('reconnect-required')

    const client = createClient(token)
    const accountId = await client
      .getAccountId()
      .catch(async (error: unknown) => {
        if (error instanceof DriveClientError && error.status === 401) {
          await forgetToken(token)
          throw new DriveAuthError('reconnect-required')
        }
        throw error
      })
    if (expectedAccountId && expectedAccountId !== accountId)
      throw new DriveAuthError('account-changed')
    return { accountId, client }
  }
}
