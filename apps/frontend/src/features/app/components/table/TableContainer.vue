<script setup lang="ts">
import { BPlaceholder } from 'bootstrap-vue-next'

/**
 * The frame of a list: its controls (`TableToolbar`), its table (`ListTable` or
 * `DataTable`) and what goes with it, then a row with its Add button and, at
 * the right, the list's own actions. When `empty`, the `empty` sentence instead
 * of the controls and the table; before the first answer, a placeholder line.
 */
defineProps<{
  /**
   * The list has no entries (`ListSlice.empty`). null while that is not known
   * yet: a placeholder line in place of both the table and the sentence.
   */
  empty: boolean | null
}>()
defineSlots<{
  /** What shows without entries, e.g. "There are no host overrides yet." */
  empty(): unknown
  /** The table's controls, e.g. its `TableToolbar`: not while there are no entries. */
  toolbar?(): unknown
  /** The table, and what follows it, e.g. a notice. */
  default(): unknown
  /** The list's `AddButton`; none for a list the user cannot add to, e.g. a log. */
  add?(): unknown
  /** Actions on the whole list, e.g. "Update now", at the right of Add. */
  actions?(): unknown
}>()
</script>

<template>
  <div class="border rounded p-3">
    <p
      v-if="empty !== false"
      class="text-body-secondary"
      :class="{ 'mb-0': !$slots.add && !$slots.actions }"
    >
      <slot
        v-if="empty"
        name="empty"
      />
      <BPlaceholder
        v-else
        width="40"
        animation="glow"
      />
    </p>
    <template v-else>
      <slot name="toolbar" />
      <slot />
    </template>
    <div
      v-if="$slots.add || $slots.actions"
      class="d-flex flex-wrap align-items-center gap-2"
      :class="{ 'mt-3': empty === false }"
    >
      <slot name="add" />
      <div
        v-if="$slots.actions"
        class="ms-auto"
      >
        <slot name="actions" />
      </div>
    </div>
  </div>
</template>
