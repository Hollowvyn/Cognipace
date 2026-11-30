import { message as uiMessage } from '@/lib/i18n'
import {
  msgCogniPacePractice,
  msgCollapseOverlay,
  msgCollapseOverlay7d311a,
  msgOpeningTheStudyPanel,
  msgRetryPanel,
  msgStudyPanel,
  msgTheStudyPanelCouldNotOpenYourSavedData,
} from '@/lib/i18n/messages'
import {
  Component,
  Suspense,
  lazy,
  useCallback,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { Button } from '@/components/ui/button'
import { SurfaceRoot } from '@/components/ui/surface'
import type { ExpandedOverlayEntryProps } from './expanded-overlay-entry'

type Props = Omit<ExpandedOverlayEntryProps, 'takePendingFocus'>
const loadPanel = () =>
  import('./expanded-overlay-entry').then((module) => ({
    default: module.ExpandedOverlayEntry,
  }))

class PanelLoadBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  override render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

export function DeferredExpandedOverlay(props: Props) {
  const [resource, setResource] = useState(() => ({
    Panel: lazy(loadPanel),
    attempt: 0,
  }))
  const pendingFocus = useRef(false)
  const takePendingFocus = useCallback(() => {
    const owned = pendingFocus.current
    pendingFocus.current = false
    return owned
  }, [])
  const { Panel, attempt } = resource
  function pending(failed: boolean) {
    return (
      <SurfaceRoot
        aria-label={uiMessage(msgStudyPanel)}
        className="flex flex-col gap-3 p-4"
        data-cp-overlay-mode="expanded"
        onBlurCapture={(event) => {
          if (
            event.relatedTarget instanceof Node &&
            !event.currentTarget.contains(event.relatedTarget)
          )
            pendingFocus.current = false
        }}
        onFocusCapture={() => {
          pendingFocus.current = true
        }}
        role="complementary"
        surface="overlay"
        theme={props.themeMode}
      >
        <h2 className="font-semibold">{uiMessage(msgCogniPacePractice)}</h2>
        <p role={failed ? 'alert' : 'status'}>
          {failed
            ? uiMessage(msgTheStudyPanelCouldNotOpenYourSavedData)
            : uiMessage(msgOpeningTheStudyPanel)}
        </p>
        <div className="flex flex-wrap gap-2">
          {failed ? (
            <Button
              onClick={() => {
                setResource((prior) => ({
                  Panel: lazy(loadPanel),
                  attempt: prior.attempt + 1,
                }))
              }}
            >
              {uiMessage(msgRetryPanel)}
            </Button>
          ) : null}
          <Button
            aria-label={uiMessage(msgCollapseOverlay)}
            onClick={props.commands.onCollapse}
            variant="outline"
          >
            {uiMessage(msgCollapseOverlay7d311a)}
          </Button>
        </div>
      </SurfaceRoot>
    )
  }
  return (
    <PanelLoadBoundary fallback={pending(true)} key={attempt}>
      <Suspense fallback={pending(false)}>
        <Panel {...props} takePendingFocus={takePendingFocus} />
      </Suspense>
    </PanelLoadBoundary>
  )
}
