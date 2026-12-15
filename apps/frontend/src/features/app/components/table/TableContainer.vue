<script setup lang="ts">
/**
 * The frame of a list: its controls (`TableToolbar`), its table (`ListTable` or
 * `DataTable`) and what goes with it, then a row with its Add button and, at
 * the right, the list's own actions. When `empty`, an empty state with the
 * `empty` sentence and the Add button instead of the controls and the table;
 * before the first answer, a placeholder line.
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
  <div class="border rounded pa-3">
    <v-skeleton-loader
      v-if="empty === null"
      type="text"
      max-width="40%"
    />
    <v-list-empty v-else-if="empty">
      <template #text>
        <slot name="empty" />
      </template>
      <template
        v-if="$slots.add"
        #actions
      >
        <slot name="add" />
      </template>
    </v-list-empty>
    <!-- Mounted, hidden, before the first answer: a table the firewall pages
         asks for its first page itself (DataTable's update:options). -->
    <div
      v-if="empty !== true"
      v-show="empty === false"
    >
      <slot name="toolbar" />
      <slot />
    </div>
    <div
      v-if="(empty === false && $slots.add) || $slots.actions"
      class="d-flex flex-wrap align-center ga-2"
      :class="{ 'mt-3': empty === false }"
    >
      <slot
        v-if="empty === false"
        name="add"
      />
      <div
        v-if="$slots.actions"
        class="ms-auto"
      >
        <slot name="actions" />
      </div>
    </div>
  </div>
</template>
