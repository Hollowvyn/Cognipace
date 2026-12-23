import { useQuery } from '@tanstack/react-query'

import { sendMessage } from '@/extension/runtime-client'
import { queryKeys } from '@/platform/query/query-keys'
import { settingsAppearanceSchema } from './appearance-contracts'

export function useAppearance() {
  return useQuery({
    queryKey: queryKeys.settings.appearance(),
    queryFn: async () =>
      settingsAppearanceSchema.parse(
        await sendMessage('settings.getAppearance', { surface: 'dashboard' }),
      ),
  })
}
