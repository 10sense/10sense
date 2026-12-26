<script setup lang="ts">
import { computed, nextTick, provide, useTemplateRef, watch } from 'vue'
import type { Message } from '@shared/i18n/message'
import { keepFocus } from '@/features/app/composables/keepFocus'
import { listPendingKey } from '../apiNotice'
import LoadErrorNotice from '../LoadErrorNotice.vue'
import EmptyListCard from '../EmptyListCard.vue'

/**
 * The frame of a list: a row at the right with the list's own actions and its
 * Add button, then its controls (`TableToolbar`), its table (`ListTable` or
 * `DataTable`) and what goes with it. When `empty`, an empty state with the
 * `empty` sentence and the Add button instead of the controls and the table.
 * Before the first answer the frame is there already, and the table shows its
 * placeholder rows while it loads (`listPendingKey`): nothing moves when the rows
 * arrive. When the list did not load, the reason in place of the table; the
 * controls stay, to refresh or search again.
 */
const props = defineProps<{
  /** The list has no entries (`ListSlice.empty`). null while that is not known yet. */
  empty: boolean | null
  /** Why the list did not load (`ListSlice.error`): in place of the table, also of its earlier rows. */
  error?: Message[] | null
}>()

provide(
  listPendingKey,
  computed(() => props.empty === null)
)
const hasTable = computed(() => !!props.error || props.empty !== true)

const root = useTemplateRef<HTMLElement>('root')
// The control in use may go with the table, e.g. Refresh or a search begun before the first answer.
watch(hasTable, () => void keepFocus(nextTick, () => root.value))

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
  <div
    ref="root"
    tabindex="-1"
  >
    <!-- The Add button has its place before the first answer too (most lists have entries),
         and when the list did not load: adding needs no list. -->
    <div
      v-if="(hasTable && $slots.add) || $slots.actions"
      class="d-flex flex-wrap align-center justify-end ga-2 mb-2"
    >
      <slot name="actions" />
      <slot
        v-if="hasTable"
        name="add"
      />
    </div>
    <v-list-empty
      v-if="!hasTable"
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
    </v-list-empty>
    <div v-if="hasTable">
      <slot name="toolbar" />
      <LoadErrorNotice :error="error">
        <slot />
      </LoadErrorNotice>
    </div>
  </div>
</template>
