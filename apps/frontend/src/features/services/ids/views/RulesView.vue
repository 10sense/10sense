<script setup lang="ts">
import { computed, onMounted, ref, toRef, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import { refDebounced } from '@vueuse/core'
import { BButton } from 'bootstrap-vue-next'
import ManageBar from '@/features/app/components/ManageBar.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'
import ActionError from '@/features/app/components/ActionError.vue'
import { selectionSlice } from '@/store/slices'
import ServicePage from '../../components/ServicePage.vue'
import { editPath, servicesPaths } from '../../paths'
import IdsGate from '../components/IdsGate.vue'
import RuleFilter from '../components/RuleFilter.vue'
import { useIdsRulesStore, type InstalledRule } from '../stores/rules'
import { useIdsServiceStore } from '../stores/service'

/**
 * The installed rules: tens of thousands, so the firewall pages, sorts and
 * searches them. The table asks for the page it shows (`update:options`).
 */
const rules = useIdsRulesStore()
const { list, metadata, toggle, setMany } = rules
const { apply, control } = useIdsServiceStore()
const { t } = useTranslation()
onMounted(() => void metadata.load())

const actionLabel = (action: string) =>
  action === 'drop'
    ? t('services.intrusion_detection.actions.drop')
    : action === 'alert'
      ? t('services.intrusion_detection.actions.alert')
      : action

// Keys are the firewall's sort fields; the rule's state sorts as `status`.
const columns = computed((): DataColumn<InstalledRule>[] => [
  { key: 'status', title: t('services.intrusion_detection.rules.columns.enabled') },
  { key: 'sid', title: t('services.intrusion_detection.rules.columns.sid'), rowHeader: true },
  {
    key: 'action',
    title: t('services.intrusion_detection.rules.columns.action'),
    value: (row) => actionLabel(row.action),
  },
  {
    key: 'source',
    title: t('services.intrusion_detection.rules.columns.source'),
    cellProps: { class: 'text-break' },
  },
  {
    key: 'classtype',
    title: t('services.intrusion_detection.rules.columns.classtype'),
    sortable: false,
  },
  {
    key: 'msg',
    title: t('services.intrusion_detection.rules.columns.message'),
    value: 'message',
  },
])
const table = useColumns(columns)

// The table goes back to the first page itself on a new search; a filter does it here.
const search = refDebounced(toRef(rules.filters, 'search'), 400)
const page = ref(1)
watch(
  () => ({ ...rules.filters.filters }),
  () => (page.value === 1 ? void list.reload() : (page.value = 1)),
  { deep: true }
)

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
      <DataTable
        v-model:selected="selection.ids"
        v-model:page="page"
        :headers="table.headers"
        :items="list.rows"
        item-value="sid"
        :items-length="list.total"
        :search="search"
        :caption="$t('services.intrusion_detection.rules.caption')"
        :to="(row) => editPath(servicesPaths.idsRules, row.sid)"
        :selecting="managing"
        :loading="list.loading"
        @update:options="list.load"
      >
        <template #item.status="{ item }">
          <v-switch
            :model-value="item.enabled"
            :disabled="toggle.busy"
            :aria-label="$t('services.intrusion_detection.rules.toggle', { sid: item.sid })"
            @update:model-value="toggle.run(item.sid, $event === true)"
          />
        </template>
        <template #item.sid="{ item, to }">
          <RowLink :to="managing ? undefined : to">{{ item.sid }}</RowLink>
        </template>
      </DataTable>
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
