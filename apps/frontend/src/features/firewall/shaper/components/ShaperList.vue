<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import ActionError from '@/features/app/components/ActionError.vue'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import ImportExport from '@/features/app/components/table/ImportExport.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'
import TabPage from '@/features/app/components/TabPage.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import type { ActionSlice } from '@/store/slices'
import { createPath, editPath } from '../../paths'
import type { ShaperList } from '../columns'
import { useShaperStore, type ShaperRecord, type ShaperRecords } from '../stores/shaper'

/**
 * A list of the shaper (index.volt's grids): each record's switch first and
 * its description last, after the page's `columns`. CSV import and export
 * where upstream has them; Reset next to Add, as upstream next to Apply.
 */
const props = defineProps<{
  kind: ShaperList
  records: ShaperRecords & Partial<CsvActions>
  columns: DataColumn<ShaperRecord>[]
  /** Where the list is: its drawers are under it. */
  listPath: string
  /** The field that numbers a record without a description: `number` or `sequence`. */
  numberKey: 'number' | 'sequence'
}>()

interface CsvActions {
  importCsv: ActionSlice<[payload: string]>
  exportCsv: ActionSlice<[]>
}

const { label } = useFieldText(`firewall.shaper.${props.kind}`)
const { reset } = useShaperStore()
const { list, toggle } = props.records
onMounted(() => void list.load())

const search = ref('')
const needle = computed(() => search.value.trim().toLowerCase())
const rows = computed(() =>
  list.rows.filter(
    (record) =>
      needle.value === '' ||
      Object.values(record.fields).some((value) => value.toLowerCase().includes(needle.value))
  )
)

/** A record's name: its description, else its number. */
const nameOf = (record: ShaperRecord) =>
  record.fields.description || `#${record.fields[props.numberKey] ?? ''}`

const columns = computed((): DataColumn<ShaperRecord>[] => [
  { key: 'enabled', title: label('enabled') },
  ...props.columns,
  {
    key: 'description',
    title: label('description'),
    value: nameOf,
    rowHeader: true,
  },
])
const table = useColumns(columns)

const csv = computed(() =>
  props.records.importCsv && props.records.exportCsv
    ? { importer: props.records.importCsv, exporter: props.records.exportCsv }
    : null
)
</script>

<template>
  <TabPage
    :error="list.error"
    :retry="list.load"
  >
    <ActionError :action="toggle" />
    <ActionError :action="reset" />
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t(`firewall.shaper.${kind}.empty`) }}</template>
      <template #toolbar>
        <TableToolbar
          :table="table"
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        >
          <SearchField v-model="search" />
          <template
            v-if="csv"
            #tools
          >
            <ImportExport
              :importer="csv.importer"
              :exporter="csv.exporter"
              :no-export="list.rows.length === 0"
            />
          </template>
        </TableToolbar>
      </template>
      <DataTable
        :headers="table.headers"
        :items="rows"
        item-value="id"
        :caption="$t(`firewall.shaper.${kind}.caption`)"
        :to="(record) => editPath(listPath, record.id)"
        :row-enabled="(record) => record.enabled"
        :loading="list.loading"
      >
        <template #item.enabled="{ item }">
          <v-switch
            :model-value="item.enabled"
            :disabled="toggle.busy"
            :aria-label="$t(`firewall.shaper.${kind}.toggle`, { name: nameOf(item) })"
            @update:model-value="toggle.run(item.id, $event === true)"
          />
        </template>
        <template #item.description="{ item, to }">
          <RowLink
            :to="to"
            :enabled="item.enabled"
            >{{ nameOf(item) }}</RowLink
          >
        </template>
      </DataTable>
      <template #actions>
        <ConfirmingButton
          :title="$t('firewall.shaper.reset.title')"
          :message="$t('firewall.shaper.reset.message')"
          :confirm-label="$t('firewall.shaper.reset.label')"
          :loading="reset.busy"
          @confirm="reset.run()"
        >
          {{ $t('firewall.shaper.reset.label') }}
        </ConfirmingButton>
      </template>
      <template #add>
        <AddButton :to="createPath(listPath)">
          {{ $t(`firewall.shaper.${kind}.add`) }}
        </AddButton>
      </template>
    </TableContainer>
  </TabPage>
</template>
