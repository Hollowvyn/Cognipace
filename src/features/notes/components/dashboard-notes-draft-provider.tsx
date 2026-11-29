import { type ReactNode, useState } from 'react'
import {
  createEditorRegistry,
  DashboardNoteRegistries,
} from '../hooks/use-problem-notes-controller'

/** Draft ownership follows the dashboard document through route changes. */
export function DashboardNotesDraftProvider({
  children,
}: {
  children: ReactNode
}) {
  const [registries] = useState(() => ({
    problem: createEditorRegistry(),
    reflection: createEditorRegistry(),
  }))
  return (
    <DashboardNoteRegistries.Provider value={registries}>
      {children}
    </DashboardNoteRegistries.Provider>
  )
}
