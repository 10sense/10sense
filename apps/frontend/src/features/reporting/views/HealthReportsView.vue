<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useHealthCategory } from '../composables/useHealthCategory'
import { detailPath, reportingPaths } from '../paths'
import { useHealthReportsStore } from '../stores/healthReports'

const store = useHealthReportsStore()
const categoryName = useHealthCategory()

const query = ref('')
const rows = computed(() => {
  const needle = query.value.trim().toLowerCase()
  return store.list.rows.filter(({ id, category }) =>
    [id, categoryName(category)].some((text) => text.toLowerCase().includes(needle))
  )
})
onMounted(() => void store.list.load())
</script>

<template>
  <TabPage
    :error="store.list.error"
    :retry="store.list.load"
  >
    <TableContainer :empty="store.list.empty">
      <template #empty>{{ $t('reporting.health.reports.empty') }}</template>
      <template #toolbar>
        <TableToolbar>
          <SearchField v-model="query" />
        </TableToolbar>
      </template>
      <ListTable
        :caption="$t('reporting.health.reports.caption')"
        :rows="rows"
        :row-key="({ id }) => id"
        :to="({ id }) => detailPath(reportingPaths.healthReports, id)"
        :loading="store.list.loading"
        :empty-text="$t('reporting.common.no_matches')"
      >
        <template #header>
          <th scope="col">{{ $t('reporting.health.reports.columns.report') }}</th>
          <th scope="col">{{ $t('reporting.health.reports.columns.category') }}</th>
        </template>
        <template #row="{ row, to }">
          <th
            scope="row"
            class="font-weight-regular"
          >
            <RowLink :to="to">{{ row.id }}</RowLink>
          </th>
          <td>{{ categoryName(row.category) }}</td>
        </template>
      </ListTable>
    </TableContainer>
  </TabPage>
</template>
