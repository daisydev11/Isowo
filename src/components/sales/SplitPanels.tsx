import { useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { useIsDesktop } from '@/hooks/useMediaQuery'
import { useStoredState } from '@/hooks/useStoredState'

const MIN = 38
const MAX = 70

/**
 * Two panels side by side with a divider that can be dragged (or moved with the
 * arrow keys) to resize them. Below 1024px the panels stack and the divider goes.
 */
export function SplitPanels({ left, right }: { left: ReactNode; right: ReactNode }) {
  const desktop = useIsDesktop()
  const [split, setSplit] = useStoredState<number>('isowo.newSale.split', 60)
  const container = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)
  const clamp = (value: number) => Math.min(MAX, Math.max(MIN, value))

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    dragging.current = true
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragging.current || !container.current) return
    const rect = container.current.getBoundingClientRect()
    if (rect.width > 0) setSplit(clamp(((event.clientX - rect.left) / rect.width) * 100))
  }
  const stop = () => { dragging.current = false }
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') { event.preventDefault(); setSplit((s) => clamp(s - 2)) }
    if (event.key === 'ArrowRight') { event.preventDefault(); setSplit((s) => clamp(s + 2)) }
  }

  if (!desktop) {
    return (
      <div className="space-y-4">
        {left}
        {right}
      </div>
    )
  }

  return (
    <div ref={container} className="flex items-stretch">
      <div className="min-w-0" style={{ width: `${clamp(split)}%` }}>{left}</div>
      <div
        role="separator"
        tabIndex={0}
        aria-orientation="vertical"
        aria-label="Resize the item list and cart"
        aria-valuemin={MIN}
        aria-valuemax={MAX}
        aria-valuenow={Math.round(clamp(split))}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={stop}
        onPointerCancel={stop}
        onKeyDown={onKeyDown}
        className="group flex w-8 shrink-0 cursor-col-resize touch-none items-center justify-center rounded-md"
      >
        <span className="relative flex h-full w-px justify-center bg-border transition-colors group-hover:bg-primary/40">
          <span className="absolute top-1/2 flex -translate-y-1/2 flex-col gap-1 bg-background py-1.5">
            {[0, 1, 2, 3].map((dot) => <span key={dot} className="size-1 rounded-full bg-muted-foreground/60 group-hover:bg-primary" />)}
          </span>
        </span>
      </div>
      <div className="min-w-0 flex-1">{right}</div>
    </div>
  )
}
