<script setup lang="ts">
import { computed, provide, reactive } from 'vue'
import type { Message } from '@shared/i18n/message'
import { useLoadFailed } from '@/features/app/composables/useLoadState'
import { tabLoadErrorKey, tabLoadFailedKey } from '../apiNotice'
import EmptyListCard from '../EmptyListCard.vue'
import LoadError from '../LoadError.vue'

/**
 * The frame of a list: a row at the right with the list's own actions and its
 * Add button, then its controls (`TableToolbar`), its table (`ListTable` or
 * `DataTable`) and what goes with it. When `empty`, an empty state with the
 * `empty` sentence and the Add button instead of the controls and the table;
 * before the first answer, a placeholder line.
 *
 * When the list did not load, the frame stays and its table says why in its
 * own place, with Retry (`useTabLoadError`); the frame says so itself where
 * what it holds does not.
 */
const props = defineProps<{
  /**
   * The list has no entries (`ListSlice.empty`). null while that is not known
   * yet: a placeholder line in place of both the table and the sentence.
   */
  empty: boolean | null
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
const claimed = reactive(new Set<symbol>())
if (isOwn) {
  provide(tabLoadErrorKey, {
    error: computed(() => props.error ?? null),
    retry: computed(() => props.retry),
    claimed,
  })
  provide(
    tabLoadFailedKey,
    computed(() => !!props.error)
  )
}
const hasFailed = useLoadFailed(() => (isOwn ? !!props.error : undefined))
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
      v-else-if="empty === true && !hasFailed"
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
         asks for its first page itself (DataTable's update:options). Shown
         when the list did not load: the table says so in its place. -->
    <div
      v-if="empty !== true || hasFailed"
      v-show="empty === false || hasFailed"
    >
      <slot name="toolbar" />
      <!-- Its own error, where nothing in the frame says it. -->
      <LoadError
        v-if="isOwn && claimed.size === 0"
        :error="error"
        :retry="retry"
      />
      <slot />
    </div>
  </div>
</template>
