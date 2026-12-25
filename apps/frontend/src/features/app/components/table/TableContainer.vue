<script setup lang="ts">
import { useLoadFailed } from '@/features/app/composables/useLoadState'
import EmptyListCard from '../EmptyListCard.vue'

/**
 * The frame of a list: a row at the right with the list's own actions and its
 * Add button, then its controls (`TableToolbar`), its table (`ListTable` or
 * `DataTable`) and what goes with it. When `empty`, an empty state with the
 * `empty` sentence and the Add button instead of the controls and the table;
 * before the first answer, a placeholder line, or nothing when the list did
 * not load (what reports that says why, e.g. the tab).
 */
const props = withDefaults(
  defineProps<{
    /**
     * The list has no entries (`ListSlice.empty`). null while that is not known
     * yet: a placeholder line in place of both the table and the sentence.
     */
    empty: boolean | null
    /** The list did not load; by default, whether the tab's load failed. */
    failed?: boolean
  }>(),
  // Not false when left out: the tab's state then.
  { failed: undefined }
)
const hasFailed = useLoadFailed(() => props.failed)
defineSlots<{
  /** What shows without entries, e.g. "There are no host overrides yet." */
  empty(): unknown
  /** The table's controls, e.g. its `TableToolbar`: not while there are no entries. */
  toolbar?(): unknown
  /** The table, and what follows it, e.g. a notice. */
  default(): unknown
  /** The list's `AddButton`; none for a list the user cannot add to, e.g. a log. */
  add?(): unknown
  /** Actions on the whole list, e.g. "Update now", left of Add. */
  actions?(): unknown
}>()
</script>

<template>
  <div>
    <div
      v-if="(empty === false && $slots.add) || $slots.actions"
      class="d-flex flex-wrap align-center justify-end ga-2 mb-2"
    >
      <slot name="actions" />
      <slot
        v-if="empty === false"
        name="add"
      />
    </div>
    <v-skeleton-loader
      v-if="empty === null && !hasFailed"
      type="text"
      max-width="40%"
    />
    <v-list-empty
      v-else-if="empty === true"
      text-width="100%"
      class="align-stretch"
    >
      <template #text>
        <EmptyListCard>
          <div class="text-medium-emphasis">
            <slot name="empty" />
          </div>
          <div
            v-if="$slots.add"
            class="mt-5"
          >
            <slot name="add" />
          </div>
        </EmptyListCard>
      </template>
      <template
        v-if="$slots.add && !empty"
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
  </div>
</template>
