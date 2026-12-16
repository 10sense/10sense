<script setup lang="ts">
import { onMounted } from 'vue'
import RefreshButton from '@/features/app/components/RefreshButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import { formatNumber } from '@/lib/format'
import ReportingPage from '../components/ReportingPage.vue'
import { useNetflowCacheStore } from '../stores/netflowCache'

const store = useNetflowCacheStore()
onMounted(() => void store.list.load())
</script>

<template>
  <ReportingPage
    page="netflow"
    :error="store.list.error"
    :retry="store.list.load"
  >
    <template #actions>
      <RefreshButton
        :loading="store.list.loading"
        @click="store.list.load()"
      />
    </template>
    <ListTable
      :caption="$t('reporting.netflow.cache.caption')"
      :rows="store.list.rows"
      :row-key="({ flow }) => flow"
      :loading="store.list.loading"
      :empty-text="store.isLoaded ? $t('reporting.netflow.cache.empty') : undefined"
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
  </ReportingPage>
</template>
