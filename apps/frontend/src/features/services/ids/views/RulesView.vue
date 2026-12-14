<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import { watchDebounced } from '@vueuse/core'
import { BButton, BFormCheckbox, BTd, BTh } from 'bootstrap-vue-next'
import ManageBar from '@/features/app/components/ManageBar.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import SelectableList from '@/features/app/components/selection/SelectableList.vue'
import SelectAll from '@/features/app/components/selection/SelectAll.vue'
import SelectItem from '@/features/app/components/selection/SelectItem.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import EmptyState from '@/features/app/components/table/EmptyState.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useDataTable, type DataColumn } from '@/features/app/components/table/useDataTable'
import ActionError from '@/features/settings/components/common/ActionError.vue'
import { selectionSlice } from '@/store/slices'
import ServicePage from '../../components/ServicePage.vue'
import { editPath, servicesPaths } from '../../paths'
import IdsGate from '../components/IdsGate.vue'
import RuleFilter from '../components/RuleFilter.vue'
import { useIdsRulesStore, type InstalledRule } from '../stores/rules'
import { useIdsServiceStore } from '../stores/service'

/**
 * The installed rules: tens of thousands, so the firewall pages, sorts and
 * searches them. The table asks for the page it shows.
 */
const rules = useIdsRulesStore()
const { list, metadata, toggle, setMany } = rules
const { apply, control } = useIdsServiceStore()
const { t } = useTranslation()

const actionLabel = (action: string) =>
  action === 'drop'
    ? t('services.intrusion_detection.actions.drop')
    : action === 'alert'
      ? t('services.intrusion_detection.actions.alert')
      : action

// Column ids are the firewall's sort fields; the rule's state sorts as `status`.
const columns = computed((): DataColumn<InstalledRule>[] => [
  {
    id: 'status',
    label: t('services.intrusion_detection.rules.columns.enabled'),
    value: (row) => String(row.enabled),
  },
  {
    id: 'sid',
    label: t('services.intrusion_detection.rules.columns.sid'),
    value: (row) => row.sid,
    fixed: true,
  },
  {
    id: 'action',
    label: t('services.intrusion_detection.rules.columns.action'),
    value: (row) => row.action,
  },
  {
    id: 'source',
    label: t('services.intrusion_detection.rules.columns.source'),
    value: (row) => row.source,
  },
  {
    id: 'classtype',
    label: t('services.intrusion_detection.rules.columns.classtype'),
    value: (row) => row.classtype,
    unsortable: true,
  },
  {
    id: 'msg',
    label: t('services.intrusion_detection.rules.columns.message'),
    value: (row) => row.message,
  },
])
const table = useDataTable({
  rows: () => list.rows,
  columns,
  rowKey: (row) => row.sid,
  server: { total: () => list.total },
})

const query = () => ({ page: table.page, pageSize: table.pageSize, sort: table.sort })
watch(query, (next) => void list.load(next), { deep: true })
// A new search or filter starts again on the first page.
watchDebounced(
  () => [rules.filters.search, { ...rules.filters.filters }],
  () => (table.page === 1 ? void list.load(query()) : table.setPage(1)),
  { debounce: 400, deep: true }
)
onMounted(() => {
  void list.load(query())
  void metadata.load()
})

/** Choosing rules of the page shown, to alert or drop them all (upstream's "Alert selected"). */
const selection = selectionSlice(
  () => list.rows,
  (row: InstalledRule) => row.sid
)
const managing = computed(() => selection.managing)
async function setSelected(action: 'alert' | 'drop') {
  if (
    await setMany.run(
      selection.rows.map((row) => row.sid),
      action
    )
  )
    selection.stop()
}
// Another page has other rules: what was chosen goes with its page.
watch(
  () => list.rows,
  () => selection.setAll(false)
)

const filtered = computed(
  () => rules.filters.search !== '' || Object.keys(rules.filters.filters).length > 0
)
/** A search with no match leaves the table, with "No matches". */
const empty = computed(() => (filtered.value && list.empty !== null ? false : list.empty))
</script>

<template>
  <ServicePage
    page="ids"
    :control="control"
    :error="list.error"
    :retry="list.reload"
    :apply="apply"
  >
    <IdsGate />
    <TableContainer :empty="empty">
      <template #empty>{{ $t('services.intrusion_detection.rules.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          :table="table"
          refreshable
          :loading="list.loading"
          @refresh="list.reload()"
        >
          <SearchField v-model="rules.filters.search" />
          <label
            for="ids-rules-filter"
            class="visually-hidden"
            >{{ $t('services.intrusion_detection.rules.filter.label') }}</label
          >
          <RuleFilter
            id="ids-rules-filter"
            v-model="rules.filters.filters"
            :metadata="metadata.data ?? {}"
          />
        </TableToolbar>
      </template>
      <ActionError :action="toggle" />
      <ActionError :action="setMany" />
      <SelectableList
        v-slot="{ checkboxId, toggle: choose }"
        :selection="selection"
        id-prefix="ids-rule"
      >
        <DataTable
          :table="table"
          :caption="$t('services.intrusion_detection.rules.caption')"
          :to="managing ? undefined : (row) => editPath(servicesPaths.idsRules, row.sid)"
          :on-row-click="managing ? (row) => choose(row.sid) : undefined"
          :loading="list.loading"
        >
          <template
            v-if="managing"
            #headStart
          >
            <BTh scope="col">
              <SelectAll :label="$t('services.intrusion_detection.rules.select_all')" />
            </BTh>
          </template>
          <template
            v-if="managing"
            #rowStart="{ row }"
          >
            <BTd>
              <SelectItem :item="row.sid" />
            </BTd>
          </template>
          <template #cell="{ id, row, to }">
            <BTd v-if="id === 'status'">
              <BFormCheckbox
                :model-value="row.enabled"
                switch
                :disabled="toggle.busy"
                :aria-label="$t('services.intrusion_detection.rules.toggle', { sid: row.sid })"
                @update:model-value="toggle.run(row.sid, $event === true)"
              />
            </BTd>
            <BTh
              v-else-if="id === 'sid'"
              scope="row"
            >
              <label
                v-if="managing"
                :for="checkboxId(row.sid)"
                class="mb-0"
                >{{ row.sid }}</label
              >
              <RowLink
                v-else
                :to="to"
                >{{ row.sid }}</RowLink
              >
            </BTh>
            <BTd v-else-if="id === 'action'">{{ actionLabel(row.action) }}</BTd>
            <BTd
              v-else-if="id === 'source'"
              class="text-break"
              >{{ row.source }}</BTd
            >
            <BTd v-else-if="id === 'classtype'">{{ row.classtype }}</BTd>
            <BTd v-else>{{ row.message }}</BTd>
          </template>
          <template #empty>
            <EmptyState
              v-if="filtered"
              :text="$t('services.common.no_matches')"
            />
          </template>
        </DataTable>
      </SelectableList>
      <ManageBar
        :managing="managing"
        :selected-count="selection.rows.length"
        @manage="selection.start()"
        @done="selection.stop()"
      >
        <template #actions>
          <BButton
            variant="link"
            size="sm"
            class="p-0"
            :disabled="setMany.busy"
            @click="setSelected('alert')"
          >
            {{ $t('services.intrusion_detection.rules.alert_selected') }}
          </BButton>
          <BButton
            variant="link"
            size="sm"
            class="p-0"
            :disabled="setMany.busy"
            @click="setSelected('drop')"
          >
            {{ $t('services.intrusion_detection.rules.drop_selected') }}
          </BButton>
        </template>
      </ManageBar>
    </TableContainer>
  </ServicePage>
</template>
