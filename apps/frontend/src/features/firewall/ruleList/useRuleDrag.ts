import { ref } from 'vue'

interface Draggable {
  id: string
}

export interface RuleDragOptions<Rule extends Draggable> {
  /** Whether the rules `ids` can be moved before `target`. */
  accepts(ids: readonly string[], target: Rule): boolean
  /** The rules a drag from `rule`'s handle moves, in the order they go in. */
  dragged(rule: Rule): string[]
  /** Moves `ids` before `target`. */
  drop(ids: string[], target: Rule): void
}

/**
 * Drag and drop of rules by a handle, with HTML5 drag events: dropping on a
 * rule moves the dragged ones before it (`move_rule_before`). Nothing moves on
 * the page itself; the list reloads in the firewall's new order. The handle
 * takes `handleAttrs`, the row or card `rowAttrs` (`DataTable`'s `rowAttrs`).
 * "Move here", for the chosen rules, does the same without a pointer.
 */
export function useRuleDrag<Rule extends Draggable>(options: RuleDragOptions<Rule>) {
  /** The ids being dragged; empty while there is no drag. */
  const dragging = ref<string[]>([])
  /** The rule the drag is over, where a drop would put them. */
  const over = ref<string | null>(null)

  function reset() {
    dragging.value = []
    over.value = null
  }

  const accepts = (rule: Rule) => dragging.value.length > 0 && options.accepts(dragging.value, rule)

  function handleAttrs(rule: Rule) {
    return {
      draggable: 'true',
      onDragstart(event: DragEvent) {
        dragging.value = options.dragged(rule)
        if (!event.dataTransfer) return
        event.dataTransfer.effectAllowed = 'move'
        // Firefox starts no drag without data.
        event.dataTransfer.setData('text/plain', dragging.value.join(','))
        const row = (event.target as Element | null)?.closest('tr, li')
        if (row) event.dataTransfer.setDragImage(row, 0, 0)
      },
      onDragend: reset,
    }
  }

  function rowAttrs(rule: Rule) {
    return {
      onDragover(event: DragEvent) {
        if (!accepts(rule)) return
        event.preventDefault()
        if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
        over.value = rule.id
      },
      onDragleave(event: DragEvent) {
        // Leaving a cell for another cell of the row is no leaving.
        const row = event.currentTarget as Element
        if (row.contains(event.relatedTarget as Node | null)) return
        if (over.value === rule.id) over.value = null
      },
      onDrop(event: DragEvent) {
        if (!accepts(rule)) return
        event.preventDefault()
        const ids = dragging.value
        reset()
        options.drop(ids, rule)
      },
    }
  }

  /** The rule a drop would go before: shown so. */
  const isTarget = (rule: Rule) => over.value === rule.id

  return { handleAttrs, rowAttrs, isTarget }
}
