import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => vi.unstubAllGlobals())

it('validates bounded runtime objects without probing dynamic code capability', async () => {
  vi.resetModules()
  const dynamicCode = vi.fn(() => {
    throw new Error('Synthetic CSP forbids dynamic code')
  })
  vi.stubGlobal('Function', dynamicCode)
  await import('./configure-zod')
  const { z } = await import('zod')
  const schema = z.object({
    id: z.string().max(40),
    count: z.number().int().min(0),
  })
  expect(schema.parse({ id: 'synthetic', count: 2 })).toEqual({
    id: 'synthetic',
    count: 2,
  })
  expect(schema.safeParse({ id: 'synthetic', count: -1 }).success).toBe(false)
  expect(dynamicCode).not.toHaveBeenCalled()
})
