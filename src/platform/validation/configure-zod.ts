import { z } from 'zod'

// Extension CSP disallows JIT compilation and its dynamic-code capability probe.
z.config({ jitless: true })
