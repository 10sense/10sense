<script setup lang="ts">
import { onMounted } from 'vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import { formatNumber } from '@/lib/format'
import TabPage from '@/features/app/components/TabPage.vue'
import { useNetflowCacheStore } from '../stores/netflowCache'

const store = useNetflowCacheStore()
onMounted(() => void store.list.load())
</script>

<template>
  <TabPage
    :error="store.list.error"
    :retry="store.list.load"
  >
    <TableContainer :empty="store.list.empty">
      <template #empty>{{ $t('reporting.netflow.cache.empty') }}</template>
      <ListTable
        :caption="$t('reporting.netflow.cache.caption')"
        :rows="store.list.rows"
        :row-key="({ flow }) => flow"
        :loading="store.list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('reporting.netflow.cache.columns.flow') }}</th>
          <th scope="col">{{ $t('reporting.netflow.cache.columns.interface') }}</th>
          <th scope="col">{{ $t('reporting.netflow.cache.columns.destinations') }}</th>
          <th scope="col">{{ $t('reporting.netflow.cache.columns.sources') }}</th>
          <th scope="col">{{ $t('reporting.netflow.cache.columns.packets') }}</th>
        </template>
        <template #row="{ row }">
          <th
            scope="row"
            class="font-weight-regular"
          >
            {{ row.flow }}
          </th>
          <td>{{ row.interface }}</td>
          <td>{{ formatNumber(row.destinations) }}</td>
          <td>{{ formatNumber(row.sources) }}</td>
          <td>{{ formatNumber(row.packets) }}</td>
        </template>
      </ListTable>
    </TableContainer>
  </TabPage>
</template>
