import { resolve } from 'node:path'
import ts from 'typescript'
import { expect, it } from 'vitest'

const projectRoot = resolve(import.meta.dirname, '../../..')
const config = ts.readConfigFile(
  resolve(projectRoot, 'tsconfig.json'),
  (file) => ts.sys.readFile(file),
)
const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, projectRoot)
const program = ts.createProgram(parsed.fileNames, parsed.options)
const checker = program.getTypeChecker()
const nonNumericCallables = new WeakMap<ts.Type, boolean>()
const legacyTimerIsActive = program
  .getSourceFiles()
  .some(
    (source) =>
      source.fileName.startsWith(resolve(projectRoot, 'src/')) &&
      !/\.(?:test|spec)\.|\/testing\//.test(source.fileName) &&
      source.statements.some(
        (node) =>
          ts.isImportDeclaration(node) &&
          ts.isStringLiteral(node.moduleSpecifier) &&
          /\/timer-display(?:\.[jt]sx?)?$/.test(node.moduleSpecifier.text),
      ),
  )

// Collect case identities only; semantic queries stay inside each source case.
const presentationSources = program.getSourceFiles().flatMap((source) => {
  const file = source.fileName.slice(projectRoot.length + 1)
  if (!file.startsWith('src/') || /\.(?:test|spec)\.|\/testing\//.test(file))
    return []
  // This legacy timer has no active surface import; active overlay timers use
  // the locale-aware duration formatter. Do not change its machine datetime.
  if (file === 'src/components/ui/timer-display.tsx' && !legacyTimerIsActive)
    return []
  // Components and their display projections own visible/accessible strings.
  // Database, protocol and persistence modules intentionally retain canonical values.
  if (!/\/components\/|^src\/app\/|\/app-shell\/(?:domain|server)\//.test(file))
    return []
  return [[file, source] as const]
})

it.each(presentationSources)(
  'formats typed numbers before constructing presentation strings: %s',
  (file, source) => {
    const violations: string[] = []
    function visit(node: ts.Node): void {
      const candidate =
        (ts.isJsxExpression(node) &&
          node.expression &&
          !ts.isJsxAttribute(node.parent)) ||
        (ts.isBinaryExpression(node) &&
          node.operatorToken.kind === ts.SyntaxKind.PlusToken) ||
        ts.isTemplateExpression(node) ||
        (ts.isCallExpression(node) &&
          ((node.expression.getText(source) === 'String' &&
            node.arguments[0]) ||
            (ts.isPropertyAccessExpression(node.expression) &&
              /^(?:toString|toFixed|toPrecision|join)$/.test(
                node.expression.name.text,
              ))))
      if (candidate && canonicalContext(node, source, file)) {
        ts.forEachChild(node, visit)
        return
      }
      let constructsNumber = false
      if (
        ts.isJsxExpression(node) &&
        node.expression &&
        !ts.isJsxAttribute(node.parent) &&
        !definitelyNonNumericExpression(node.expression)
      ) {
        const type = checker.getTypeAtLocation(node.expression)
        const members = type.isUnion() ? type.types : [type]
        const scalar =
          ts.TypeFlags.NumberLike |
          ts.TypeFlags.StringLike |
          ts.TypeFlags.Null |
          ts.TypeFlags.Undefined
        constructsNumber =
          hasNumber(type) &&
          members.every((member) => Boolean(member.flags & scalar))
      }
      if (
        ts.isBinaryExpression(node) &&
        node.operatorToken.kind === ts.SyntaxKind.PlusToken
      ) {
        const result = checker.getTypeAtLocation(node)
        const strings = result.isUnion() ? result.types : [result]
        constructsNumber =
          strings.some((type) =>
            Boolean(type.flags & ts.TypeFlags.StringLike),
          ) &&
          (hasNumber(checker.getTypeAtLocation(node.left)) ||
            hasNumber(checker.getTypeAtLocation(node.right)))
      }
      if (ts.isTemplateExpression(node))
        constructsNumber = node.templateSpans.some((span) =>
          hasNumber(checker.getTypeAtLocation(span.expression)),
        )
      if (ts.isCallExpression(node)) {
        if (node.expression.getText(source) === 'String' && node.arguments[0])
          constructsNumber = hasNumber(
            checker.getTypeAtLocation(node.arguments[0]),
          )
        if (
          ts.isPropertyAccessExpression(node.expression) &&
          /^(?:toString|toFixed|toPrecision|join)$/.test(
            node.expression.name.text,
          )
        ) {
          const receiver = checker.getTypeAtLocation(node.expression.expression)
          if (
            /^(?:toString|toFixed|toPrecision)$/.test(node.expression.name.text)
          )
            constructsNumber = hasNumber(receiver)
          if (
            node.expression.name.text === 'join' &&
            (checker.isArrayType(receiver) || checker.isTupleType(receiver))
          )
            constructsNumber = checker
              .getTypeArguments(receiver as ts.TypeReference)
              .some(hasNumber)
        }
      }
      if (constructsNumber && !canonicalContext(node, source, file))
        violations.push(
          `${file}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}: ${node.getText(source).replace(/\s+/g, ' ').slice(0, 200)}`,
        )
      ts.forEachChild(node, visit)
    }
    visit(source)
    expect(violations, violations.join('\n')).toEqual([])
  },
)

function hasNumber(type: ts.Type): boolean {
  return type.isUnion()
    ? type.types.some(hasNumber)
    : Boolean(type.flags & ts.TypeFlags.NumberLike)
}

function definitelyNonNumericExpression(
  node: ts.Expression,
  typeChecker: ts.TypeChecker = checker,
): boolean {
  if (ts.isParenthesizedExpression(node))
    return definitelyNonNumericExpression(node.expression, typeChecker)
  if (
    ts.isStringLiteralLike(node) ||
    node.kind === ts.SyntaxKind.NullKeyword ||
    node.kind === ts.SyntaxKind.TrueKeyword ||
    node.kind === ts.SyntaxKind.FalseKeyword
  )
    return true
  if (ts.isConditionalExpression(node))
    return (
      definitelyNonNumericExpression(node.whenTrue, typeChecker) &&
      definitelyNonNumericExpression(node.whenFalse, typeChecker)
    )
  if (!ts.isCallExpression(node)) return false

  // A declared nonnumeric return needs no per-call generic instantiation.
  // Every uncertain or numeric return retains the full expression query.
  const callable = typeChecker.getTypeAtLocation(node.expression)
  const cached = nonNumericCallables.get(callable)
  if (cached !== undefined) return cached
  const signatures = typeChecker.getSignaturesOfType(
    callable,
    ts.SignatureKind.Call,
  )
  const result =
    signatures.length > 0 &&
    signatures.every((signature) =>
      definiteNonNumber(
        typeChecker.getReturnTypeOfSignature(signature),
        typeChecker,
      ),
    )
  nonNumericCallables.set(callable, result)
  return result
}

function definiteNonNumber(
  type: ts.Type,
  typeChecker: ts.TypeChecker,
): boolean {
  if (type.isUnion())
    return type.types.every((member) => definiteNonNumber(member, typeChecker))
  if (type.flags & ts.TypeFlags.TypeParameter) {
    const constraint = typeChecker.getBaseConstraintOfType(type)
    return Boolean(
      constraint &&
      constraint !== type &&
      definiteNonNumber(constraint, typeChecker),
    )
  }
  return Boolean(
    type.flags &
    (ts.TypeFlags.StringLike |
      ts.TypeFlags.BooleanLike |
      ts.TypeFlags.Null |
      ts.TypeFlags.Undefined |
      ts.TypeFlags.Void |
      ts.TypeFlags.Never |
      ts.TypeFlags.Object),
  )
}

function canonicalContext(
  node: ts.Node,
  source: ts.SourceFile,
  file: string,
): boolean {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (ts.isTaggedTemplateExpression(parent)) return true
    if (ts.isJsxAttribute(parent))
      return /^(?:data-.+|id|key|testId|className|style|name|href|src|value|defaultValue|dateTime|htmlFor|aria-controls|aria-labelledby|aria-describedby|viewBox|points|d|transform|x|y|width|height)$/.test(
        parent.name.getText(source),
      )
    if (
      ts.isPropertyAssignment(parent) &&
      /(?:Id|Key)$|^(?:id|key|resetKey|dataKey|inspectionResetKey|href|url|path|filename|fileName|d|viewBox|transform|stroke|fill|x|y|cx|cy|width|height|left|right|top|bottom|style)$/.test(
        parent.name.getText(source),
      )
    )
      return true
    if (
      ts.isVariableDeclaration(parent) &&
      /(?:Id|Key|Path|Url|URL|Filename|FileName|Token|Signature)$|^(?:d|key|id|path|url|revision|tag)$/.test(
        parent.name.getText(source),
      )
    )
      return true
    if (
      ts.isBinaryExpression(parent) &&
      parent.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      /\.style\.(?:width|height|maxHeight|left|top)$/.test(
        parent.left.getText(source),
      )
    )
      return true
    if (ts.isCallExpression(parent)) {
      const callee = parent.expression.getText(source)
      if (/^set\w*(?:Id|Key)$/.test(callee)) return true
      if (
        /^(?:Number|BigInt|parseFloat|parseInt|JSON\.stringify|Date\.parse)$|\.(?:querySelector|querySelectorAll|getElementById|closest|matches|setProperty|setItem|createElement)$/.test(
          callee,
        )
      )
        return true
      if (
        /\.setAttribute$/.test(callee) &&
        parent.arguments[0]?.getText(source) === "'start'"
      )
        return true
      // Evidence projections deliberately preserve their serialized schema
      // values, including JSON; this is not the normal numeric-cell path.
      if (
        /^Object\.entries\(\s*(?:readiness|evidence)\b/.test(
          parent.expression.getText(source),
        )
      )
        return true
    }
    if (
      ts.isNewExpression(parent) &&
      /^(?:Date|URL|Error|TypeError|RangeError|DOMException)$/.test(
        parent.expression.getText(source),
      )
    )
      return true
    if (ts.isFunctionDeclaration(parent)) {
      // These two reviewed helpers produce canonical URLs/native input values.
      if (
        file.endsWith('/github-sync-connection-dialog.tsx') &&
        parent.name?.text === 'createGitHubTokenCreationUrl'
      )
        return true
      if (
        file.endsWith('/analytics-target-editor.tsx') &&
        parent.name?.text === 'percentageText'
      )
        return true
    }
  }
  return false
}

it('keeps visible numeric units guarded while allowing canonical ids and CSS', () => {
  const source = ts.createSourceFile(
    'guard.tsx',
    [
      'const label = <span>{`${12345} reviews`}</span>',
      'const identity = <div id={`row-${12345}`} />',
      'const geometry = <div style={{ width: `${12345}px` }} />',
    ].join('\n'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  const templates: ts.TemplateExpression[] = []
  function collect(node: ts.Node) {
    if (ts.isTemplateExpression(node)) templates.push(node)
    ts.forEachChild(node, collect)
  }
  collect(source)
  expect(
    templates.map((node) =>
      canonicalContext(node, source, 'src/app/guard.tsx'),
    ),
  ).toEqual([false, true, true])
})

it('proves only nonnumeric callable contracts and retains uncertain generic and overload queries', () => {
  const fileName = resolve(projectRoot, 'typed-callables-proof.tsx')
  const source = ts.createSourceFile(
    fileName,
    [
      'declare namespace JSX { interface Element {} interface ElementChildrenAttribute { children: {} } interface IntrinsicElements { span: { children?: unknown } } }',
      'declare const count: number, active: boolean',
      'declare function text<T extends string>(value: T): T',
      'declare function chainedText<T extends string, U extends T>(value: U): U',
      'declare function numeric(): number',
      'declare function identity<T>(value: T): T',
      'declare function mixed<T extends string | number>(value: T): T',
      'declare function conditional<T extends boolean>(value: T): T extends true ? number : string',
      'declare function overloaded(value: number): number',
      'declare function overloaded(value: string): string',
      'declare function unknownReturn(): unknown',
      'declare function chainedNumber<T extends number, U extends T>(value: U): U',
      'declare function chainedMixed<T extends string | number, U extends T>(value: U): U',
      'declare function formattedAsNumber<T extends string>(value: T): number',
      'const examples = [',
      '<span>{text("x")}</span>,',
      '<span>{chainedText("x")}</span>,',
      '<span>{numeric()}</span>,',
      '<span>{identity(count)}</span>,',
      '<span>{mixed(count)}</span>,',
      '<span>{conditional(true)}</span>,',
      '<span>{overloaded(count)}</span>,',
      '<span>{overloaded("x")}</span>,',
      '<span>{unknownReturn()}</span>,',
      '<span>{chainedNumber(count)}</span>,',
      '<span>{chainedMixed(count)}</span>,',
      '<span>{active ? text("x") : identity(count)}</span>,',
      '<span>{active ? chainedText("x") : text("y")}</span>,',
      '<span>{formattedAsNumber("x")}</span>,',
      '<span>{false}</span>,',
      '<span>{null}</span>,',
      '<span>{12345}</span>,',
      ']; void examples',
    ].join('\n'),
    ts.ScriptTarget.ES2023,
    true,
    ts.ScriptKind.TSX,
  )
  const options: ts.CompilerOptions = {
    jsx: ts.JsxEmit.Preserve,
    target: ts.ScriptTarget.ES2023,
    types: [],
    skipLibCheck: true,
    noEmit: true,
  }
  const host = ts.createCompilerHost(options)
  const getSourceFile = host.getSourceFile.bind(host)
  host.getSourceFile = (name, ...args) =>
    name === fileName ? source : getSourceFile(name, ...args)
  const fixture = ts.createProgram([fileName], options, host)
  expect(fixture.getSyntacticDiagnostics(source)).toEqual([])
  expect(fixture.getSemanticDiagnostics(source)).toEqual([])
  const fixtureChecker = fixture.getTypeChecker()
  const classified: boolean[] = []
  function collect(node: ts.Node) {
    if (ts.isJsxExpression(node) && node.expression)
      classified.push(
        definitelyNonNumericExpression(node.expression, fixtureChecker),
      )
    ts.forEachChild(node, collect)
  }
  collect(source)
  expect(classified).toEqual([
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    true,
    true,
    false,
  ])
})
