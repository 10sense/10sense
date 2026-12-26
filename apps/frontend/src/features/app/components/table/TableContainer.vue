<script setup lang="ts">
import type { Message } from '@shared/i18n/message'
import { provideFrameLoad } from '@/features/app/composables/loadContext'
import EmptyListCard from '../EmptyListCard.vue'
import LoadError from '../LoadError.vue'

/**
 * The frame of a list: a row at the right with the list's own actions and its
 * Add button, then its controls (`TableToolbar`), its table (`ListTable` or
 * `DataTable`) and what goes with it. When `empty`, an empty state with the
 * `empty` sentence and the Add button instead of the controls and the table.
 * Before the first answer the frame is there already, out of reach, and the
 * table shows its placeholder rows: nothing moves when the rows arrive.
 *
 * When the list did not load, the frame stays and says why where the table
 * would be, with Retry. Its table goes, told by the frame (`useLoadContext`),
 * and not the rest: what else the frame holds, e.g. an `ActionError`, stays.
 */
const props = defineProps<{
  /**
   * The list has no entries (`ListSlice.empty`). null while that is not known
   * yet: the table's placeholder rows.
   */
  empty: boolean | null
  /**
   * Why the list did not load (`ListSlice.error`), null when it did. Left
   * out or undefined, the tab's error and `retry` (`TabPage`), which a tab with
   * one list has given already; give it where a tab or page has more to load
   * than this list. Where the tab has the very same error, only the frame shows it.
   */
  error?: Message[] | null
  /** Loads the list again; only with an `error`, as the tab's comes with its own. */
  retry?: () => unknown
}>()

const {
  failed: hasFailed,
  pending: isPending,
  error: shownError,
  retry: shownRetry,
} = provideFrameLoad({
  error: () => props.error,
  retry: () => props.retry,
  empty: () => props.empty,
})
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
    <!-- The Add button has its place before the first answer too (most lists have entries),
         and when the list did not load: adding needs no list. -->
    <div
      v-if="((empty !== true || hasFailed) && $slots.add) || $slots.actions"
      class="d-flex flex-wrap align-center justify-end ga-2 mb-2"
    >
      <slot name="actions" />
      <!-- Out of reach until it is known where it goes; the list's own actions are not. -->
      <div
        v-if="(empty !== true || hasFailed) && $slots.add"
        :inert="isPending || undefined"
      >
        <slot name="add" />
      </div>
    </div>
    <v-list-empty
      v-if="empty === true && !hasFailed"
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
    <!-- Out of reach before the first answer: there is nothing to search or sort yet. -->
    <div
      v-if="empty !== true || hasFailed"
      :inert="isPending || undefined"
    >
      <slot name="toolbar" />
      <LoadError
        :error="shownError"
        :retry="shownRetry"
      />
      <slot />
    </div>
  </div>
</template>
