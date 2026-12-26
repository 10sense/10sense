<script setup lang="ts">
import { computed, nextTick, provide, useTemplateRef, watch } from 'vue'
import { keepFocus } from '@/features/app/composables/keepFocus'
import { listPendingKey } from '../apiNotice'
import DeniedNotice from '../DeniedNotice.vue'
import EmptyListCard from '../EmptyListCard.vue'

/**
 * The frame of a list: a row at the right with the list's own actions and its
 * Add button, then its controls (`TableToolbar`), its table (`ListTable` or
 * `DataTable`) and what goes with it. When `empty`, an empty state with the
 * `empty` sentence and the Add button instead of the controls and the table.
 * Before the first answer the frame is there already, and the table shows its
 * placeholder rows while it loads: nothing moves when the rows arrive. It stays
 * so, without rows, when the first load fails (`listPendingKey`); its Refresh
 * and Add can be used.
 */
const props = defineProps<{
  /** The list has no entries (`ListSlice.empty`). null while that is not known yet. */
  empty: boolean | null
  /**
   * The firewall refused the list (`ListSlice.denied`): that, in place of the
   * table, its controls and the empty state. Give it where a tab has more than
   * this list to load; a tab with one list says so itself (`TabPage`).
   */
  denied?: boolean
}>()

provide(
  listPendingKey,
  computed(() => props.empty === null)
)
const hasTable = computed(() => !props.denied && props.empty !== true)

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
    </v-list-empty>
    <div v-if="hasTable">
      <slot name="toolbar" />
      <slot />
    </div>
  </div>
</template>
