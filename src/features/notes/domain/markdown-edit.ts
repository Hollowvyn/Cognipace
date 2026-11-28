export type MarkdownEditAction =
  | 'heading'
  | 'list'
  | 'link'
  | 'inline-code'
  | 'code-block'
  | { kind: 'prompt'; heading: 'Approach' | 'Mistakes' | 'Complexity' }

export function wrapMarkdownSelection(
  value: string,
  start: number,
  end: number,
  before: string,
  after: string,
) {
  return {
    value:
      value.slice(0, start) +
      before +
      value.slice(start, end) +
      after +
      value.slice(end),
    selectionStart: start + before.length,
    selectionEnd: end + before.length,
  }
}

function prefixSelectedLines(
  value: string,
  start: number,
  end: number,
  prefix: string,
) {
  const firstLine = value.slice(0, start).lastIndexOf('\n') + 1
  let addedLength = 0
  const lines = value.slice(firstLine, end).split('\n')
  const prefixed = lines
    .map((line, index) => {
      // A selection ending immediately after a line break excludes the next line.
      if (index > 0 && index === lines.length - 1 && line === '') return line
      addedLength += prefix.length
      return prefix + line
    })
    .join('\n')
  return {
    value: value.slice(0, firstLine) + prefixed + value.slice(end),
    selectionStart: start + prefix.length,
    selectionEnd: end + addedLength,
  }
}

function codeDelimiter(text: string, minimum: number) {
  const ticks = text.match(/`+/g) ?? []
  return '`'.repeat(
    ticks.reduce((length, run) => Math.max(length, run.length + 1), minimum),
  )
}

function linkSelection(value: string, start: number, end: number) {
  if (start === end) {
    return {
      value: value.slice(0, start) + '[link text](https://)' + value.slice(end),
      selectionStart: start + 1,
      selectionEnd: start + 10,
    }
  }
  const text = value.slice(start, end).replace(/[\\[\]]/g, '\\$&')
  const template = '[' + text + '](https://'
  const caret = start + template.length
  return {
    value: value.slice(0, start) + template + ')' + value.slice(end),
    selectionStart: caret,
    selectionEnd: caret,
  }
}

/** Format a textarea selection, preserving its surrounding source text. */
export function editMarkdownSelection(
  value: string,
  start: number,
  end: number,
  action: MarkdownEditAction,
) {
  if (action === 'heading' || action === 'list')
    return prefixSelectedLines(
      value,
      start,
      end,
      action === 'heading' ? '## ' : '- ',
    )
  if (action === 'link') return linkSelection(value, start, end)

  const selected = value.slice(start, end)
  if (action === 'inline-code') {
    const delimiter = codeDelimiter(selected, 1)
    // CommonMark strips a single space pair around nonblank code spans.
    const padding =
      selected.startsWith('`') ||
      selected.endsWith('`') ||
      (selected.startsWith(' ') && selected.endsWith(' ') && selected.trim())
        ? ' '
        : ''
    return wrapMarkdownSelection(
      value,
      start,
      end,
      delimiter + padding,
      padding + delimiter,
    )
  }

  const newline = value.includes('\r\n') ? '\r\n' : '\n'
  const breakBefore = start > 0 && value[start - 1] !== '\n' ? newline : ''
  if (typeof action === 'object') {
    return wrapMarkdownSelection(
      value,
      start,
      end,
      breakBefore + '## ' + action.heading + newline + newline,
      '',
    )
  }

  const delimiter = codeDelimiter(selected, 3)
  const breakAfter =
    end < value.length &&
    value[end] !== '\n' &&
    value.slice(end, end + 2) !== '\r\n'
      ? newline
      : ''
  return wrapMarkdownSelection(
    value,
    start,
    end,
    breakBefore + delimiter + newline,
    (selected.endsWith('\n') ? '' : newline) + delimiter + breakAfter,
  )
}
