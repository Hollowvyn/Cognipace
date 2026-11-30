import { createElement, Fragment, type ReactNode } from 'react'

import {
  displayNumber,
  requiredMessageValue,
  resolveMessagePattern,
  type MessageDefinition,
} from './index'

/** Keep emphasis, links and isolated user text movable as named message values. */
export function messageParts(
  definition: MessageDefinition,
  values: Readonly<Record<string, ReactNode>> = {},
): ReactNode {
  const pattern = resolveMessagePattern(definition, values)
  const parts: ReactNode[] = []
  let offset = 0
  for (const match of pattern.matchAll(/\{([A-Za-z_][A-Za-z_0-9]*)\}/g)) {
    parts.push(pattern.slice(offset, match.index))
    const value = requiredMessageValue(values, match[1]!)
    parts.push(
      createElement(
        Fragment,
        { key: `${match.index}-${match[1]}` },
        typeof value === 'number' ? displayNumber(value) : value,
      ),
    )
    offset = match.index + match[0].length
  }
  parts.push(pattern.slice(offset))
  return parts
}
