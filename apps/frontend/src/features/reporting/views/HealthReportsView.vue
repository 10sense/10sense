<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import SearchField from '@/features/app/components/form/SearchField.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import ReportingPage from '../components/ReportingPage.vue'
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
  <ReportingPage
    page="health"
    :error="store.list.error"
    :retry="store.list.load"
  >
    <TableToolbar>
      <SearchField v-model="query" />
    </TableToolbar>
    <ListTable
      :caption="$t('reporting.health.reports.caption')"
      :rows="rows"
      :row-key="({ id }) => id"
      :to="({ id }) => detailPath(reportingPaths.healthReports, id)"
      :loading="store.list.loading"
      :empty-text="query ? $t('reporting.common.no_matches') : $t('reporting.health.reports.empty')"
    >
      <template #header>
        <BTh scope="col">{{ $t('reporting.health.reports.columns.report') }}</BTh>
        <BTh scope="col">{{ $t('reporting.health.reports.columns.category') }}</BTh>
      </template>
      <template #row="{ row, to }">
        <BTh
          scope="row"
          class="fw-normal"
        >
          <RowLink :to="to">{{ row.id }}</RowLink>
        </BTh>
        <BTd>{{ categoryName(row.category) }}</BTd>
      </template>
    </ListTable>
  </ReportingPage>
</template>
