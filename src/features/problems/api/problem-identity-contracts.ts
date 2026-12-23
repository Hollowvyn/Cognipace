import { z } from 'zod'
import { problemDifficulties } from '../domain/problem'

// Compact readers need identities, not the Library's mutation/backup schemas.
export const problemDifficultySchema = z.enum(problemDifficulties)
export const problemSlugSchema = z.string().trim().min(1)
