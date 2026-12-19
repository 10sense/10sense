<script setup lang="ts">
import { provide } from 'vue'
import { selectionKey, type Selection } from './selection'

/**
 * Selection over a list the caller renders: a table, a `<ul>`, anything. It
 * renders no markup. It gives its slot the selection state and helpers, and
 * gives the `SelectAll` and `SelectItem` checkboxes inside it the selection.
 * The state itself is a store's `selectionSlice`.
 */
const props = withDefaults(
  defineProps<{
    selection: Selection
    /** Prefix for the checkbox ids (`<prefix>-select-<key>`), unique on the page. */
    idPrefix?: string
  }>(),
  { idPrefix: 'item' }
)

defineSlots<{
  default(props: {
    /** Manage mode: show the checkboxes; a click on an item toggles it. */
    managing: boolean
    isSelected: (key: string) => boolean
    toggle: (key: string) => void
    checkboxId: (key: string) => string
  }): unknown
}>()

const isSelected = (key: string) => props.selection.ids.includes(key)
const toggle = (key: string) => props.selection.set(key, !isSelected(key))
const checkboxId = (key: string) => `${props.idPrefix}-select-${key}`

provide(selectionKey, { selection: () => props.selection, isSelected, toggle, checkboxId })
</script>

<template>
  <slot
    :managing="selection.managing"
    :is-selected="isSelected"
    :toggle="toggle"
    :checkbox-id="checkboxId"
  />
</template>
