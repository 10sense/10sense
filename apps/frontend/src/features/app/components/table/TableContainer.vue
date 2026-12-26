<script setup lang="ts">
import { computed, provide } from 'vue'
import type { Message } from '@shared/i18n/message'
import { useLoadFailed } from '@/features/app/composables/useLoadState'
import { provideLoadError } from '@/features/app/composables/useTabLoadError'
import { listPendingKey } from '../apiNotice'
import DeniedNotice from '../DeniedNotice.vue'
import EmptyListCard from '../EmptyListCard.vue'
import LoadError from '../LoadError.vue'

/**
 * The frame of a list: a row at the right with the list's own actions and its
 * Add button, then its controls (`TableToolbar`), its table (`ListTable` or
 * `DataTable`) and what goes with it. When `empty`, an empty state with the
 * `empty` sentence and the Add button instead of the controls and the table.
 * Before the first answer the frame is there already, out of reach, and the
 * table shows its placeholder rows (`listPendingKey`): nothing moves when the
 * rows arrive.
 *
 * When the list did not load, the frame stays and its table says why in its
 * own place, with Retry (`useTabLoadError`); the frame says so itself where
 * what it holds does not.
 */
const props = defineProps<{
  /**
   * The list has no entries (`ListSlice.empty`). null while that is not known
   * yet: the table's placeholder rows.
   */
  empty: boolean | null
  /**
   * The firewall refused the list (`ListSlice.denied`): that, in place of the
   * table, its controls and the empty state. Give it where a tab has more than
   * this list to load; a tab with one list says so itself (`TabPage`).
   */
  denied?: boolean
  /**
   * Why the list did not load (`ListSlice.error`), null when it did. Left
   * out, the tab's error (`TabPage`), which a tab with one list has given
   * already; give it where a tab or page has more to load than this list.
   * Either always or never: the frame does not follow a change between the two.
   */
  error?: Message[] | null
  /** Loads the list again, with `error`. */
  retry?: () => unknown
}>()

const isOwn = props.error !== undefined
const own = isOwn
  ? provideLoadError(
      () => props.error,
      () => props.retry
    )
  : undefined
const hasFailed = useLoadFailed(() => (isOwn ? !!props.error : undefined))
const isPending = computed(() => props.empty === null && !hasFailed.value)
provide(listPendingKey, isPending)
const hasTable = computed(() => !props.denied && (props.empty !== true || hasFailed.value))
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
      v-if="(hasTable && $slots.add) || $slots.actions"
      class="d-flex flex-wrap align-center justify-end ga-2 mb-2"
    >
      <slot name="actions" />
      <!-- Out of reach until it is known where it goes; the list's own actions are not. -->
      <div
        v-if="hasTable && $slots.add"
        :inert="isPending || undefined"
      >
        <slot name="add" />
      </div>
    </div>
    <v-list-empty
      v-if="!hasTable"
      text-width="100%"
      class="align-stretch"
    >
      <template #text>
        <EmptyListCard>
          <DeniedNotice v-if="denied" />
          <div
            v-else
            class="text-medium-emphasis"
          >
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
      v-if="hasTable"
      :inert="isPending || undefined"
    >
      <slot name="toolbar" />
      <!-- Its own error, where nothing in the frame says it. -->
      <LoadError
        v-if="own"
        :error="own.isClaimed.value ? null : error"
        :retry="retry"
      />
      <slot />
    </div>
  </div>
</template>
