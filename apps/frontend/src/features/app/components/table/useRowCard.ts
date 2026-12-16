import { shallowRef, useId, watch, type ShallowRef } from 'vue'
import { onKeyStroke, useTimeoutFn } from '@vueuse/core'

export interface RowCard<T> {
  /** Id of the card, for the row link's `aria-describedby`. */
  id: string
  open: ShallowRef<{ row: T; key: string; anchor: HTMLElement } | null>
  /** Event handlers for a row (`tbody-tr-attrs`): hover and keyboard focus. */
  rowAttrs: (row: T) => Record<string, (event: Event) => void>
  /** The card id while the card is open on this row. */
  describedBy: (row: T) => string | undefined
  keep: () => void
  leave: () => void
  hide: () => void
}

/**
 * State of a table's one row card: which row has it open and where it hangs
 * (the row's header cell). It opens on mouse hover (not touch) and on keyboard
 * focus, and closes on Escape or when `rows` change. Opening waits, so
 * crossing the table doesn't flash cards; closing waits, so the pointer can
 * move from the row into the card. `RowCard` shows it.
 */
export function useRowCard<T>(key: (row: T) => string, rows: () => unknown): RowCard<T> {
  const id = useId()
  const open = shallowRef<{ row: T; key: string; anchor: HTMLElement } | null>(null)
  let pending: { row: T; key: string; anchor: HTMLElement } | null = null

  const { start: openSoon, stop: cancelOpen } = useTimeoutFn(
    () => {
      open.value = pending
    },
    350,
    { immediate: false }
  )
  const { start: closeSoon, stop: keep } = useTimeoutFn(
    () => {
      open.value = null
    },
    150,
    { immediate: false }
  )

  function show(row: T, event: Event, now: boolean) {
    // The row's header cell: a `<th>`, or a data table's cell with the role.
    const anchor = (event.currentTarget as HTMLElement).querySelector<HTMLElement>(
      'th, [role="rowheader"]'
    )
    if (!anchor) return
    keep()
    cancelOpen()
    pending = { row, key: key(row), anchor }
    if (now) open.value = pending
    else openSoon()
  }

  function leave() {
    cancelOpen()
    closeSoon()
  }

  function hide() {
    cancelOpen()
    keep()
    open.value = null
  }

  const rowAttrs = (row: T) => ({
    onPointerenter: (event: Event) => {
      if ((event as PointerEvent).pointerType !== 'touch') show(row, event, false)
    },
    onPointerleave: leave,
    // Keyboard focus only: focus given back after a mouse click (e.g. when
    // the detail view closes) doesn't reopen the card.
    onFocusin: (event: Event) => {
      if ((event.target as Element).matches(':focus-visible')) show(row, event, true)
    },
    onFocusout: leave,
    onClick: hide,
  })

  const describedBy = (row: T) => (open.value?.key === key(row) ? id : undefined)

  onKeyStroke('Escape', hide)
  watch(rows, hide)

  return { id, open, rowAttrs, describedBy, keep, leave, hide }
}
