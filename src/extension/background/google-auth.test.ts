import { expect, it, vi } from 'vitest'
import { DriveClientError } from '@/platform/google/drive-client'
import { createDriveAuth } from './google-auth'

it('rechecks the opaque account for every worker operation', async () => {
  const getAccountId = vi
    .fn<() => Promise<string>>()
    .mockResolvedValueOnce('account-a')
    .mockResolvedValueOnce('account-b')
  const client = { getAccountId }
  const createClient = vi.fn(() => client)
  const auth = createDriveAuth({
    createClient,
    readToken: () => Promise.resolve('synthetic-access-token'),
  })

  await expect(auth('account-a')).resolves.toEqual({
    accountId: 'account-a',
    client,
  })
  await expect(auth('account-a')).rejects.toMatchObject({
    code: 'account-changed',
  })
  expect(createClient).toHaveBeenCalledWith('synthetic-access-token')
  expect(getAccountId).toHaveBeenCalledTimes(2)
})

it('asks for reconnection when the noninteractive token is unavailable', async () => {
  const createClient = vi.fn(() => ({
    getAccountId: () => Promise.resolve('account'),
  }))
  const auth = createDriveAuth({
    createClient,
    readToken: () => Promise.resolve(null),
  })
  await expect(auth()).rejects.toMatchObject({ code: 'reconnect-required' })
  expect(createClient).not.toHaveBeenCalled()
})

it('removes a rejected token from Chrome cache before requesting reconnection', async () => {
  const forgetToken = vi.fn(() => Promise.resolve())
  const auth = createDriveAuth({
    createClient: () => ({
      getAccountId: () =>
        Promise.reject(new DriveClientError('authorization', 'Expired', 401)),
    }),
    readToken: () => Promise.resolve('synthetic-expired-token'),
    forgetToken,
  })
  await expect(auth()).rejects.toMatchObject({ code: 'reconnect-required' })
  expect(forgetToken).toHaveBeenCalledExactlyOnceWith('synthetic-expired-token')
})
