<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useTimeoutFn } from '@vueuse/core'
import PendingChangesButton from '@/features/app/components/PendingChangesButton.vue'
import { offerPendingChanges } from '@/features/app/composables/pendingChanges'
import RefreshButton from '@/features/app/components/RefreshButton.vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import PanelTabs from '@/features/app/components/panel/PanelTabs.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import MockActions from '../components/MockActions.vue'
import MockCell from '../components/MockCell.vue'
import MockCardForm from '../components/MockCardForm.vue'
import MockMultiSelect from '../components/MockMultiSelect.vue'
import MockSelect from '../components/MockSelect.vue'
import MockNotice from '../components/MockNotice.vue'
import type { PanelTabDef } from '@/features/app/nav'
import { hasAdvanced, hasContent, mockRowId, type MockView } from '../types'
import { mdiPlus } from '@mdi/js'

/**
 * L for a mocked page: tabs and page actions, a notice, sample cards and/or a
 * sample table, a component, then the page's other states as samples.
 */
const props = withDefaults(
  defineProps<{ title: string; view?: MockView; tabs?: PanelTabDef[] }>(),
  { view: () => ({}), tabs: undefined }
)
const route = useRoute()
const creates = computed(() => [props.view.create ?? []].flat())
const hasToolbar = computed(() => {
  const { table, search, filter } = props.view
  return Boolean(table && (search || filter))
})
/**
 * Where the refresh button is: at the right end of the bar above the table, or
 * of the tabs if there is none.
 */
const toolsIn = computed(() => {
  if (!props.view.refresh) return undefined
  return hasToolbar.value ? 'toolbar' : 'tabs'
})
const hasActions = computed(
  () =>
    creates.value.length > 0 || (props.view.actions?.length ?? 0) > 0 || toolsIn.value === 'tabs'
)

/** Nothing to load: the refresh button only shows what it looks like. */
const {
  isPending: refreshing,
  start: refresh,
  stop: stopRefresh,
} = useTimeoutFn(() => {}, 1000, { immediate: false })
const cards = computed(() => props.view.cards?.filter((card) => !card.danger) ?? [])
const dangerCards = computed(() => props.view.cards?.filter((card) => card.danger) ?? [])
const hasSample = computed(() => Boolean(props.view.cards || props.view.table))

const listPath = computed(() => route.path.replace(/\/(edit\/.*|create)$/, ''))
const createTo = computed(() => (props.view.createDrawer ? `${listPath.value}/create` : undefined))
const detailTo = computed(() =>
  props.view.drawer
    ? (row: string[]) => `${listPath.value}/edit/${encodeURIComponent(mockRowId(props.view, row))}`
    : undefined
)
const rowKey = (row: string[]) => (props.view.drawer ? mockRowId(props.view, row) : row.join('|'))

const advanced = ref(false)
const query = ref('')
const chosen = ref('')
const picked = ref<string[]>([])
watch(
  () => props.view,
  () => {
    stopRefresh()
    advanced.value = false
    query.value = ''
    chosen.value = ''
    picked.value = []
  }
)

/** The values of a column to filter by; the last two mean that there is none. */
const valuesOf = (column: number) =>
  [...new Set((props.view.table?.rows ?? []).map((row) => row[column] ?? ''))]
    .filter((value) => !['', '–', 'Any'].includes(value))
    .sort()
const allText = computed(() => `${props.view.filter?.label}: all`)
const filterOptions = computed(() => {
  const { filter } = props.view
  return !filter || 'multiple' in filter ? [] : valuesOf(filter.column)
})
const multiOptions = computed(() => {
  const { filter } = props.view
  return filter && 'multiple' in filter ? [...new Set(filter.columns.flatMap(valuesOf))] : undefined
})

function passesFilter(row: string[]): boolean {
  const { filter } = props.view
  if (!filter) return true
  if (!('multiple' in filter)) return !chosen.value || row[filter.column] === chosen.value
  return filter.columns.every((column) => {
    const wanted = valuesOf(column).filter((value) => picked.value.includes(value))
    return !wanted.length || wanted.includes(row[column] ?? '')
  })
}
const rows = computed(() => {
  const needle = query.value.trim().toLowerCase()
  return (props.view.table?.rows ?? []).filter(
    (row) => passesFilter(row) && row.some((value) => value.toLowerCase().includes(needle))
  )
})
const emptyText = computed(() =>
  query.value || chosen.value || picked.value.length
    ? 'No matches.'
    : (props.view.emptyText ?? 'Nothing here yet.')
)

/** Nothing to apply in a mock-up: a pending state to show, that Apply leaves as it is. */
const mockPending = { pending: true, applying: false, error: null, marks: 1, apply: async () => {} }
offerPendingChanges('mock', () => (props.view.pending ? mockPending : undefined))
</script>

<template>
  <div>
    <div class="d-flex flex-wrap align-center justify-space-between ga-2 mb-1">
      <h1 class="text-title-large mb-0">{{ title }}</h1>
      <PendingChangesButton />
    </div>
    <p
      v-if="!view.component || hasSample"
      class="text-body-small text-medium-emphasis"
    >
      Static mock-up:
      {{ hasSample ? 'sample data, nothing is saved.' : 'content not designed yet.' }}
    </p>

    <div
      v-if="tabs || hasActions"
      class="d-flex flex-wrap align-start gc-3"
    >
      <PanelTabs
        v-if="tabs"
        :label="`${title} views`"
        :tabs="tabs"
      />
      <div class="d-flex ga-2 ms-auto mb-3">
        <v-btn
          v-for="action in creates"
          :key="action"
          :to="createTo"
          color="primary"
          variant="outlined"
          size="small"
        >
          <v-icon
            :icon="mdiPlus"
            class="me-2"
            aria-hidden="true"
          />
          {{ action }}
        </v-btn>
        <MockActions
          v-if="view.actions"
          :actions="view.actions"
          color="primary"
        />
        <RefreshButton
          v-if="toolsIn === 'tabs'"
          :loading="refreshing"
          @click="refresh()"
        />
      </div>
    </div>

    <MockNotice
      v-if="view.notice"
      :notice="view.notice"
    />

    <div
      v-if="cards.length"
      class="mock-cards"
    >
      <CheckField
        v-if="hasAdvanced(cards)"
        id="mock-page-advanced"
        v-model="advanced"
        label="Advanced"
        switch
      />
      <MockCardForm
        v-for="card in cards"
        :key="`${route.path}/${card.title}`"
        v-show="hasContent(card, advanced)"
        :card="card"
        :advanced="advanced"
      />
      <div
        v-if="view.save"
        class="d-flex justify-end mb-3"
      >
        <v-btn
          color="primary"
          variant="flat"
          >{{ view.save }}</v-btn
        >
      </div>
    </div>

    <TableToolbar
      v-if="hasToolbar"
      :refreshable="toolsIn === 'toolbar' && view.refresh"
      :loading="refreshing"
      @refresh="refresh()"
    >
      <SearchField
        v-if="view.search"
        v-model="query"
      />
      <template v-if="view.filter">
        <label
          for="mock-page-filter"
          class="d-sr-only"
          >{{ view.filter.label }}</label
        >
        <MockMultiSelect
          v-if="multiOptions"
          id="mock-page-filter"
          v-model="picked"
          class="multi-filter"
          small
          :options="multiOptions"
          :placeholder="view.filter.label"
        />
        <MockSelect
          v-else
          id="mock-page-filter"
          :model-value="chosen || allText"
          :options="[allText, ...filterOptions]"
          small
          @update:model-value="chosen = $event === allText ? '' : $event"
        />
      </template>
    </TableToolbar>

    <ListTable
      v-if="view.table"
      :caption="title"
      :rows="rows"
      :row-key="rowKey"
      :to="(row) => detailTo?.(row)"
      :empty-text="emptyText"
    >
      <template #header>
        <th
          v-for="label in view.table.columns"
          :key="label"
          scope="col"
        >
          {{ label }}
        </th>
      </template>
      <template #row="{ row, to }">
        <MockCell
          v-for="(label, i) in view.table.columns"
          :key="label"
          :view="view"
          :row="row"
          :column="i"
          :to="to"
        />
      </template>
    </ListTable>

    <component
      :is="view.component"
      v-if="view.component"
      embedded
    />

    <!-- Below the Save button and whatever else the page shows. -->
    <div
      v-if="dangerCards.length"
      class="mock-cards mt-4"
    >
      <MockCardForm
        v-for="card in dangerCards"
        :key="`${route.path}/${card.title}`"
        :card="card"
      />
    </div>

    <section
      v-if="view.states"
      class="mock-states mt-4"
      aria-labelledby="mock-states-title"
    >
      <h2
        id="mock-states-title"
        class="text-title-medium"
      >
        Other states of this page (mock-up)
      </h2>
      <div
        v-for="state in view.states"
        :key="state.when"
        class="border-s ps-3 mb-3"
      >
        <h3 class="text-body-small font-weight-semibold mb-2">{{ state.when }}</h3>
        <MockNotice
          v-if="state.notice"
          :notice="state.notice"
        />
        <component
          :is="state.component"
          v-if="state.component"
        />
      </div>
    </section>
  </div>
</template>

<style scoped>
.multi-filter {
  width: 18rem;
}
.mock-cards,
.mock-states {
  max-width: 40rem;
}
</style>
