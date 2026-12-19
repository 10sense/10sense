<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import { mdiCircle } from '@mdi/js'
import SearchField from '@/features/app/components/form/SearchField.vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import CsvImportExport from '@/features/app/components/table/CsvImportExport.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'
import TabPage from '@/features/app/components/TabPage.vue'
import { createPath, editPath, firewallPaths } from '../../paths'
import { useCategoriesStore, type Category } from '../stores/categories'

/** Categories (category.volt): searched by name; imported and exported as CSV. */
const store = useCategoriesStore()
const { list } = store
const { t } = useTranslation()
onMounted(() => void list.load())

const search = ref('')
const needle = computed(() => search.value.trim().toLowerCase())
const rows = computed(() =>
  list.rows.filter((row) => row.name.toLowerCase().includes(needle.value))
)

const columns = computed((): DataColumn<Category>[] => [
  { key: 'color', title: t('firewall.categories.columns.color') },
  { key: 'name', title: t('firewall.categories.columns.name'), rowHeader: true },
  {
    key: 'auto',
    title: t('firewall.categories.columns.auto'),
    value: (row) => (row.auto ? t('common.yes') : t('common.no')),
  },
])
const table = useColumns(columns)
</script>

<template>
  <TabPage
    :error="list.error"
    :retry="list.load"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('firewall.categories.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          :table="table"
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        >
          <SearchField v-model="search" />
          <template #tools>
            <CsvImportExport
              :importer="store.importCsv"
              :exporter="store.exportCsv"
              :no-export="list.rows.length === 0"
            />
          </template>
        </TableToolbar>
      </template>
      <DataTable
        :headers="table.headers"
        :items="rows"
        item-value="id"
        :caption="$t('firewall.categories.caption')"
        :to="(row) => editPath(firewallPaths.categories, row.id)"
        :loading="list.loading"
      >
        <template #item.color="{ item }">
          <v-icon
            v-if="item.color"
            :icon="mdiCircle"
            :color="`#${item.color}`"
            :aria-label="item.color"
          />
        </template>
        <template #item.name="{ item, to }">
          <RowLink :to="to">{{ item.name }}</RowLink>
        </template>
      </DataTable>
      <template #add>
        <AddButton :to="createPath(firewallPaths.categories)">
          {{ $t('firewall.categories.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </TabPage>
</template>
