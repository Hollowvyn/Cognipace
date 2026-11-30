import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

const sourceRoot = resolve(import.meta.dirname, '../..')
const productionPaths = sourceFiles(sourceRoot).filter(
  (path) =>
    /\.tsx?$/.test(path) &&
    !/\.(?:test|spec)\.|\/testing\/|\/i18n\/(?:messages|quantity-messages)\.ts$|\.d\.ts$/.test(
      path,
    ),
)
const textAttributes = new Set([
  'aria-label',
  'aria-valuetext',
  'aria-roledescription',
  'ariaLabel',
  'accessibleName',
  'accessibleDescription',
  'label',
  'tooltip',
  'title',
  'description',
  'caption',
  'placeholder',
  'kicker',
  'eyebrow',
  'message',
  'rowLabelHeading',
  'confirmLabel',
  'dismissLabel',
  'allLabel',
  'disabledReason',
  'hint',
  'error',
  'status',
  'emptyMessage',
  'fallbackMessage',
  'secondaryActionLabel',
  'notes',
  'username',
  'describe',
])

describe('production message catalog consumption', () => {
  it('keeps rendered copy and accessible messages in the consumed catalog', () => {
    const untranslated: string[] = []
    for (const path of productionPaths) {
      const source = parse(path)
      function visit(node: ts.Node): void {
        if (ts.isJsxText(node) && /\p{L}/u.test(node.text))
          untranslated.push(location(path, source, node, node.text))
        if (
          ts.isStringLiteral(node) ||
          ts.isNoSubstitutionTemplateLiteral(node) ||
          ts.isTemplateExpression(node)
        ) {
          const visibleText = ts.isTemplateExpression(node)
            ? node.head.text +
              node.templateSpans.map((span) => span.literal.text).join('')
            : node.text
          for (
            let parent: ts.Node | undefined = node.parent;
            parent;
            parent = parent.parent
          ) {
            if (
              ts.isBinaryExpression(parent) &&
              [
                ts.SyntaxKind.EqualsEqualsEqualsToken,
                ts.SyntaxKind.ExclamationEqualsEqualsToken,
                ts.SyntaxKind.EqualsEqualsToken,
                ts.SyntaxKind.ExclamationEqualsToken,
              ].includes(parent.operatorToken.kind)
            )
              break
            if (ts.isElementAccessExpression(parent)) break
            if (
              ts.isArrayLiteralExpression(parent) ||
              ts.isPropertyAssignment(parent)
            )
              break
            if (
              ts.isCallExpression(parent) &&
              !/^(?:uiMessage|uiMessageParts)$/.test(
                parent.expression.getText(source),
              )
            )
              break
            if (ts.isJsxAttribute(parent)) {
              if (
                (textAttributes.has(parent.name.getText(source)) ||
                  (parent.name.getText(source) === 'name' &&
                    /^(?:HistoricalChart|WorkloadInspection)$/.test(
                      parent.parent.parent
                        .getText(source)
                        .split(/[\s>]/)[0]!
                        .replace('<', ''),
                    ))) &&
                /\p{L}/u.test(visibleText)
              )
                untranslated.push(location(path, source, node, visibleText))
              break
            }
            if (
              ts.isJsxExpression(parent) &&
              (ts.isJsxElement(parent.parent) ||
                ts.isJsxFragment(parent.parent))
            ) {
              if (/\p{L}/u.test(visibleText))
                untranslated.push(location(path, source, node, visibleText))
              break
            }
            if (ts.isJsxElement(parent) || ts.isJsxFragment(parent)) break
          }
        }
        ts.forEachChild(node, visit)
      }
      visit(source)
    }
    expect(untranslated).toEqual([])
  })

  it('uses named placeholders instead of concatenating catalog affixes', () => {
    const concatenated: string[] = []
    for (const path of productionPaths) {
      const source = parse(path)
      function visit(node: ts.Node): void {
        if (
          ((ts.isBinaryExpression(node) &&
            node.operatorToken.kind === ts.SyntaxKind.PlusToken) ||
            ts.isTemplateExpression(node)) &&
          /\b(?:uiMessage|uiMessageParts)\(/.test(node.getText(source))
        )
          concatenated.push(location(path, source, node, node.getText(source)))
        ts.forEachChild(node, visit)
      }
      visit(source)
    }
    expect(concatenated).toEqual([])
  })

  it('authors enum labels as messages instead of deriving English from runtime state', () => {
    const derived: string[] = []
    for (const path of productionPaths.filter((path) =>
      /\/components\/|\/app\//.test(path),
    )) {
      const source = parse(path)
      function visit(node: ts.Node): void {
        if (
          ts.isCallExpression(node) &&
          ts.isPropertyAccessExpression(node.expression) &&
          /^(?:toUpperCase|toLocaleUpperCase)$/.test(node.expression.name.text)
        )
          derived.push(location(path, source, node, node.getText(source)))
        if (
          ts.isJsxAttribute(node) &&
          node.name.getText(source) === 'className' &&
          node.initializer &&
          ts.isStringLiteral(node.initializer) &&
          /(?:^|\s)capitalize(?:\s|$)/.test(node.initializer.text)
        )
          derived.push(location(path, source, node, node.getText(source)))
        ts.forEachChild(node, visit)
      }
      visit(source)
    }
    expect(derived).toEqual([])
  })

  it('does not translate technical identifiers, CSS, DOM references or protocol syntax', () => {
    const violations: string[] = []
    for (const path of productionPaths) {
      const source = parse(path)
      function visit(node: ts.Node): void {
        if (
          ts.isCallExpression(node) &&
          /^(?:uiMessage|uiMessageParts)$/.test(node.expression.getText(source))
        ) {
          for (
            let parent: ts.Node | undefined = node.parent;
            parent;
            parent = parent.parent
          ) {
            let technical = false
            if (
              ts.isBinaryExpression(parent) &&
              /\.(?:name|displayName)$/.test(parent.left.getText(source))
            )
              technical = true
            if (ts.isElementAccessExpression(parent)) technical = true
            if (
              ts.isVariableDeclaration(parent) &&
              /(?:_QUERY|_SELECTOR|_EVENT|_ATTRIBUTE|_MIME|_FILENAME)$/.test(
                parent.name.getText(source),
              )
            )
              technical = true
            if (
              ts.isCallExpression(parent) &&
              /(?:headers\.(?:get|has|set)|matchMedia)$/.test(
                parent.expression.getText(source),
              )
            )
              technical = true
            if (
              ts.isCallExpression(parent) &&
              /\.(?:includes|indexOf|has)$/.test(
                parent.expression.getText(source),
              ) &&
              parent.arguments.some((argument) =>
                /\.key\b/.test(argument.getText(source)),
              )
            )
              technical = true
            if (
              ts.isJsxAttribute(parent) &&
              /^(?:id|className|key|role|lang|dir|aria-labelledby|aria-describedby|aria-controls|data-testid|style)$/.test(
                parent.name.getText(source),
              )
            )
              technical = true
            if (technical) {
              violations.push(
                location(path, source, node, node.getText(source)),
              )
              break
            }
            if (ts.isStatement(parent)) break
          }
        }
        ts.forEachChild(node, visit)
      }
      visit(source)
    }
    expect(violations).toEqual([])
  })

  it('maps consumed invariant table headers and series names to visible catalog labels', () => {
    const labels = new Set<string>()
    const source = parse(resolve(import.meta.dirname, 'presentation-labels.ts'))
    function collect(node: ts.Node): void {
      if (
        ts.isVariableDeclaration(node) &&
        node.name.getText(source) === 'labels' &&
        node.initializer &&
        ts.isNewExpression(node.initializer)
      ) {
        const entries = node.initializer.arguments?.[0]
        if (entries && ts.isArrayLiteralExpression(entries))
          for (const entry of entries.elements) {
            if (
              ts.isArrayLiteralExpression(entry) &&
              entry.elements[0] &&
              ts.isStringLiteral(entry.elements[0])
            )
              labels.add(entry.elements[0].text)
          }
      }
      ts.forEachChild(node, collect)
    }
    collect(source)
    const missing: string[] = []
    for (const path of productionPaths.filter((path) =>
      path.includes('/analytics/components/'),
    )) {
      const source = parse(path)
      function visit(node: ts.Node): void {
        if (
          ts.isJsxAttribute(node) &&
          /^(?:headers|columns|seriesKey)$/.test(node.name.getText(source))
        ) {
          function check(value: ts.Node): void {
            if (
              ts.isStringLiteral(value) &&
              /^[A-Z]/.test(value.text) &&
              !labels.has(value.text)
            )
              missing.push(location(path, source, value, value.text))
            ts.forEachChild(value, check)
          }
          if (node.initializer) check(node.initializer)
        }
        ts.forEachChild(node, visit)
      }
      visit(source)
    }
    expect(missing).toEqual([])
  })

  it('keeps CSS utility values and protocol replacement markers out of translatable definitions', () => {
    const technical: string[] = []
    const source = parse(resolve(import.meta.dirname, 'messages.ts'))
    for (const statement of source.statements)
      if (ts.isVariableStatement(statement)) {
        for (const declaration of statement.declarationList.declarations) {
          const value = declaration.initializer
          if (
            value &&
            ts.isStringLiteral(value) &&
            /(?:^|\s)(?:focus-visible:|hover:|bg-|text-|border-|rounded-|inline-flex|font-|h-|w-|size-|px-|py-|gap-|opacity-|transition-|z-|duration-|ease-)|^(?:application\/|Bearer\b|Content-Type\b|GET$|POST$|PUT$|PATCH$|DELETE$)/.test(
              value.text,
            )
          )
            technical.push(declaration.name.getText(source))
        }
      }
    expect(technical).toEqual([])
  })

  it('has no unconsumed message definitions that could disguise missing caller migration', () => {
    const names = new Set<string>()
    for (const file of ['messages.ts', 'quantity-messages.ts']) {
      const source = parse(resolve(import.meta.dirname, file))
      for (const statement of source.statements)
        if (ts.isVariableStatement(statement)) {
          for (const declaration of statement.declarationList.declarations)
            if (ts.isIdentifier(declaration.name))
              names.add(declaration.name.text)
        }
    }
    const consumed = new Set<string>()
    for (const path of productionPaths) {
      function visit(node: ts.Node): void {
        if (ts.isImportDeclaration(node)) return
        if (ts.isIdentifier(node) && names.has(node.text))
          consumed.add(node.text)
        ts.forEachChild(node, visit)
      }
      visit(parse(path))
    }
    expect([...names].filter((name) => !consumed.has(name))).toEqual([])
    expect(consumed.size).toBeGreaterThan(0)
  })

  it('supplies every named placeholder used by consumed complete messages', () => {
    const definitions = new Map<string, Set<string>>()
    for (const file of ['messages.ts', 'quantity-messages.ts']) {
      const source = parse(resolve(import.meta.dirname, file))
      for (const statement of source.statements)
        if (ts.isVariableStatement(statement)) {
          for (const declaration of statement.declarationList.declarations) {
            if (!ts.isIdentifier(declaration.name) || !declaration.initializer)
              continue
            const placeholders = new Set<string>()
            const text = declaration.initializer.getText(source)
            for (const match of text.matchAll(/\{([A-Za-z_]\w*)\}/g))
              placeholders.add(match[1]!)
            const plural = /["']?plural["']?:\s*['"]([^'"]+)['"]/.exec(text)
            if (plural) placeholders.add(plural[1]!)
            for (const quantity of text.matchAll(
              /["']?(\w+)["']?\s*:\s*\{\s*["']?count["']?\s*:\s*["']([^"']+)["']/g,
            )) {
              placeholders.delete(quantity[1]!)
              placeholders.add(quantity[2]!)
            }
            definitions.set(declaration.name.text, placeholders)
          }
        }
    }
    const violations: string[] = []
    for (const path of productionPaths) {
      const source = parse(path)
      function visit(node: ts.Node): void {
        if (
          ts.isCallExpression(node) &&
          /^(?:uiMessage|uiMessageParts)$/.test(node.expression.getText(source))
        ) {
          const keys: string[] = []
          const collect = (argument: ts.Node): void => {
            if (ts.isIdentifier(argument) && definitions.has(argument.text))
              keys.push(argument.text)
            if (ts.isConditionalExpression(argument)) {
              collect(argument.whenTrue)
              collect(argument.whenFalse)
            }
          }
          if (node.arguments[0]) collect(node.arguments[0])
          const values = node.arguments[1]
          const supplied = new Set(
            values && ts.isObjectLiteralExpression(values)
              ? values.properties.flatMap((property) =>
                  ts.isPropertyAssignment(property) ||
                  ts.isShorthandPropertyAssignment(property)
                    ? [property.name.getText(source)]
                    : [],
                )
              : [],
          )
          for (const key of keys)
            for (const placeholder of definitions.get(key)!)
              if (!supplied.has(placeholder))
                violations.push(
                  location(path, source, node, `${key} needs ${placeholder}`),
                )
        }
        ts.forEachChild(node, visit)
      }
      visit(source)
    }
    expect(violations).toEqual([])
  })
})

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((item) =>
    item.isDirectory()
      ? sourceFiles(`${directory}/${item.name}`)
      : [`${directory}/${item.name}`],
  )
}
function parse(path: string) {
  return ts.createSourceFile(
    path,
    readFileSync(path, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  )
}
function location(
  path: string,
  source: ts.SourceFile,
  node: ts.Node,
  value: string,
) {
  return `${path.slice(sourceRoot.length + 1)}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}: ${value.replace(/\s+/g, ' ').slice(0, 180)}`
}
