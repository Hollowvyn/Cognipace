import { message as uiMessage } from '@/lib/i18n'
import {
  msgClose,
  msgDetails3ad680,
  msgSettingDetails,
} from '@/lib/i18n/messages'
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { Info, X } from 'lucide-react'

import {
  tooltipContentClassName,
  useTooltipPresence,
} from '@/components/ui/tooltip'
import { cn } from '@/utils/cn'

interface SettingsRowProps {
  children: ReactNode
  controlClassName?: string
  hint?: ReactNode
  id: string
  label: ReactNode
  labelFor?: string
}

export function SettingsRow({
  children,
  controlClassName,
  hint,
  id,
  label,
  labelFor,
}: SettingsRowProps) {
  const labelId = readSettingsRowLabelId(id)
  const LabelElement = labelFor ? 'label' : 'div'

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1 py-2.5 first:pt-0 last:pb-0">
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2.5 md:grid-cols-[minmax(12rem,16.5rem)_minmax(12rem,34rem)] md:items-center md:gap-x-5">
        <div className="min-w-0">
          <div className="relative flex min-w-0 flex-wrap items-center gap-1.5">
            <LabelElement
              className="block min-w-0 max-w-full text-[0.9375rem] font-semibold leading-snug text-foreground [overflow-wrap:anywhere]"
              {...(labelFor ? { htmlFor: labelFor } : {})}
              id={labelId}
            >
              {label}
            </LabelElement>
            {hint ? (
              <SettingsHint
                label={
                  typeof label === 'string'
                    ? uiMessage(msgDetails3ad680, { label: label })
                    : uiMessage(msgSettingDetails)
                }
              >
                {hint}
              </SettingsHint>
            ) : null}
          </div>
        </div>
        <div className={cn('min-w-0 md:justify-self-start', controlClassName)}>
          {children}
        </div>
      </div>
    </div>
  )
}

interface SettingsHintProps {
  children: ReactNode
  label: string
}

const SETTINGS_HINT_AUTO_CLOSE_MS = 6000

export function SettingsHint({ children, label }: SettingsHintProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isReaderFocused, setIsReaderFocused] = useState(false)
  const [isReaderHovered, setIsReaderHovered] = useState(false)
  const [placement, setPlacement] = useState<'bottom' | 'top'>('bottom')
  const [availableBlockSize, setAvailableBlockSize] = useState<number | null>(
    null,
  )
  const rootRef = useRef<HTMLDivElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const tooltipId = useId()
  const tooltip = useTooltipPresence(isOpen)
  const closeHelp = useCallback((returnFocus = false) => {
    setIsOpen(false)
    if (returnFocus) {
      rootRef.current?.querySelector('button')?.focus()
    }
  }, [])

  useEffect(() => {
    if (isOpen && tooltip.isPresent) dialogRef.current?.focus()
  }, [isOpen, tooltip.isPresent])
  const updatePlacement = useCallback(() => {
    const rect = rootRef.current?.parentElement?.getBoundingClientRect()
    if (!rect) return
    const spaceAbove = Math.max(0, rect.top)
    const spaceBelow = Math.max(0, window.innerHeight - rect.bottom)
    setPlacement(spaceBelow >= spaceAbove ? 'bottom' : 'top')
    setAvailableBlockSize(Math.max(spaceAbove, spaceBelow))
  }, [])

  useEffect(() => {
    if (!isOpen) {
      return
    }

    const timeoutId =
      isReaderFocused || isReaderHovered
        ? null
        : window.setTimeout(() => closeHelp(), SETTINGS_HINT_AUTO_CLOSE_MS)

    function closeIfOutside(event: PointerEvent | FocusEvent) {
      const target = event.target

      if (!(target instanceof Node)) {
        return
      }

      if (!rootRef.current?.contains(target)) {
        closeHelp()
      }
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        closeHelp(rootRef.current?.contains(document.activeElement))
      }
    }

    document.addEventListener('pointerdown', closeIfOutside, true)
    document.addEventListener('focusin', closeIfOutside, true)
    document.addEventListener('keydown', closeOnEscape)
    document.addEventListener('scroll', updatePlacement, true)
    window.addEventListener('resize', updatePlacement)

    return () => {
      if (timeoutId !== null) window.clearTimeout(timeoutId)
      document.removeEventListener('pointerdown', closeIfOutside, true)
      document.removeEventListener('focusin', closeIfOutside, true)
      document.removeEventListener('keydown', closeOnEscape)
      document.removeEventListener('scroll', updatePlacement, true)
      window.removeEventListener('resize', updatePlacement)
    }
  }, [closeHelp, isOpen, isReaderFocused, isReaderHovered, updatePlacement])

  return (
    <div
      className="inline-flex shrink-0"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setIsReaderFocused(false)
        }
      }}
      onFocus={() => setIsReaderFocused(true)}
      onPointerEnter={() => setIsReaderHovered(true)}
      onPointerLeave={() => setIsReaderHovered(false)}
      ref={rootRef}
    >
      <button
        aria-controls={isOpen ? tooltipId : undefined}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-label={label}
        className="inline-grid size-5 shrink-0 place-items-center rounded-full bg-transparent text-foreground transition-[background-color,color,box-shadow] hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
        onClick={() => {
          if (isOpen) {
            closeHelp()
            return
          }
          updatePlacement()
          setIsOpen(true)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            closeHelp()
          }
        }}
        type="button"
      >
        <Info aria-hidden="true" className="size-3.5" />
      </button>
      {tooltip.isPresent ? (
        <div
          aria-hidden={!isOpen}
          aria-label={label}
          aria-modal="false"
          className={cn(
            tooltipContentClassName,
            'absolute start-0 w-72 max-w-full overflow-y-auto overscroll-contain bg-background px-3 py-2 text-start text-[length:var(--cp-copy-font-size)] leading-snug text-foreground [overflow-wrap:anywhere]',
            placement === 'bottom' ? 'top-full mt-2' : 'bottom-full mb-2',
          )}
          data-cp-tooltip-motion=""
          data-state={tooltip.state}
          id={tooltipId}
          inert={!isOpen}
          ref={dialogRef}
          role="dialog"
          style={
            availableBlockSize === null
              ? undefined
              : {
                  maxBlockSize: `max(0px, calc(${availableBlockSize}px - 1.5rem))`,
                }
          }
          tabIndex={isOpen ? 0 : -1}
        >
          <div className="mb-2 flex justify-end">
            <button
              aria-label={uiMessage(msgClose)}
              className="inline-grid size-5 shrink-0 place-items-center rounded-full hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => closeHelp(true)}
              tabIndex={isOpen ? undefined : -1}
              type="button"
            >
              <X aria-hidden="true" className="size-3.5" />
            </button>
          </div>
          <div>{children}</div>
        </div>
      ) : null}
    </div>
  )
}

export function readSettingsRowLabelId(id: string) {
  return `${id}-label`
}

export function readSettingsRowErrorId(id: string) {
  return `${id}-error`
}
