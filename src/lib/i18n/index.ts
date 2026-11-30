/** The currently supported message language is independent of value formatting. */
const messageLocale = 'en'
const fallbackDisplayLocale = 'en-US'
const cacheLimit = 64

type PluralForms = { other: string } & Partial<
  Record<Exclude<Intl.LDMLPluralRule, 'other'>, string>
>
export type MessageDefinition =
  | string
  | ({ plural: string } & PluralForms)
  | {
      text: string
      quantities: Readonly<Record<string, { count: string } & PluralForms>>
    }

type MessageValues = Readonly<
  Record<string, string | number | boolean | null | undefined>
>

const displayLocales = new Map<string, string>()
const numberFormats = new Map<string, Intl.NumberFormat>()
const dateFormats = new Map<string, Intl.DateTimeFormat>()
const pluralRules = new Intl.PluralRules(messageLocale)
const listFormats = new Map<string, Intl.ListFormat>()
const collators = new Map<string, Intl.Collator>()

/** Read browser preferences explicitly; unsupported or malformed tags fall back safely. */
export function getDisplayLocale(preferences?: readonly string[]): string {
  const requested =
    preferences ??
    (typeof navigator === 'undefined'
      ? []
      : navigator.languages?.length
        ? navigator.languages
        : [navigator.language])

  const key = JSON.stringify(requested)
  const cached = displayLocales.get(key)
  if (cached) return cached

  for (const preference of requested) {
    try {
      const supported = Intl.NumberFormat.supportedLocalesOf(preference)[0]
      if (supported) {
        remember(displayLocales, key, supported)
        return supported
      }
    } catch {
      // One malformed preference must not discard later valid preferences.
    }
  }

  remember(displayLocales, key, fallbackDisplayLocale)
  return fallbackDisplayLocale
}

export function displayNumber(
  value: number,
  options: Intl.NumberFormatOptions = {},
): string {
  return getNumberFormatter({ maximumFractionDigits: 20, ...options }).format(
    value,
  )
}

export function getNumberFormatter(
  options: Intl.NumberFormatOptions = {},
): Intl.NumberFormat {
  const locale = getDisplayLocale()
  const key = formatterKey(locale, options)
  let formatter = numberFormats.get(key)
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, options)
    remember(numberFormats, key, formatter)
  }
  return formatter
}

export function displayPercent(
  value: number,
  options: Omit<Intl.NumberFormatOptions, 'style'> = {},
): string {
  return displayNumber(value, { style: 'percent', ...options })
}

export function displayDate(
  value: Date | string | number,
  options: Intl.DateTimeFormatOptions = {},
): string {
  return getDateFormatter(options).format(
    value instanceof Date ? value : new Date(value),
  )
}

export function getSystemTimeZone(): string {
  return getDateFormatter().resolvedOptions().timeZone || 'UTC'
}

export function displayList(values: Iterable<string>): string {
  const locale = getDisplayLocale()
  let formatter = listFormats.get(locale)
  if (!formatter) {
    formatter = new Intl.ListFormat(locale, { type: 'unit', style: 'long' })
    remember(listFormats, locale, formatter)
  }
  return formatter.format(values)
}

export function compareDisplayText(
  left: string,
  right: string,
  options: Intl.CollatorOptions = {},
): number {
  const locale = getDisplayLocale()
  const key = JSON.stringify([locale, options])
  let collator = collators.get(key)
  if (!collator) {
    collator = new Intl.Collator(locale, options)
    remember(collators, key, collator)
  }
  return collator.compare(left, right)
}

export function getDateFormatter(
  options: Intl.DateTimeFormatOptions = {},
): Intl.DateTimeFormat {
  const locale = getDisplayLocale()
  const key = formatterKey(locale, options)
  let formatter = dateFormats.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, options)
    remember(dateFormats, key, formatter)
  }
  return formatter
}

export function message<const Text extends string>(definition: Text): Text
export function message(
  definition: MessageDefinition,
  values?: MessageValues,
): string
export function message(
  definition: MessageDefinition,
  values: MessageValues = {},
): string {
  return resolveMessagePattern(definition, values).replace(
    /\{([A-Za-z_][A-Za-z_0-9]*)\}/g,
    (_, name: string) => stringValue(requiredMessageValue(values, name)),
  )
}

export function resolveMessagePattern(
  definition: MessageDefinition,
  values: Readonly<Record<string, unknown>>,
): string {
  if (typeof definition === 'string') return definition
  if ('text' in definition) {
    let text = definition.text
    for (const [placeholder, quantity] of Object.entries(
      definition.quantities,
    )) {
      const count = requiredMessageValue(values, quantity.count)
      if (typeof count !== 'number' || !Number.isFinite(count))
        throw new Error(
          `Message quantity must be a finite number: ${quantity.count}`,
        )
      text = text.replaceAll(
        `{${placeholder}}`,
        quantity[pluralRules.select(count)] ?? quantity.other,
      )
    }
    return text
  }
  const count = requiredMessageValue(values, definition.plural)
  if (typeof count !== 'number' || !Number.isFinite(count)) {
    throw new Error(
      `Message plural value must be a finite number: ${definition.plural}`,
    )
  }
  return definition[pluralRules.select(count)] ?? definition.other
}

export function requiredMessageValue<T>(
  values: Readonly<Record<string, T>>,
  name: string,
): T {
  if (!Object.hasOwn(values, name)) {
    throw new Error(`Missing message placeholder: ${name}`)
  }
  return values[name]!
}

function stringValue(value: MessageValues[string]): string {
  return typeof value === 'number' ? displayNumber(value) : String(value ?? '')
}

function formatterKey(
  locale: string,
  options: Intl.NumberFormatOptions | Intl.DateTimeFormatOptions,
): string {
  return JSON.stringify([
    locale,
    Object.entries(options).sort(([a], [b]) => a.localeCompare(b)),
  ])
}

function remember<T>(cache: Map<string, T>, key: string, value: T): void {
  if (cache.size >= cacheLimit) cache.delete(cache.keys().next().value!)
  cache.set(key, value)
}
