<script setup lang="ts">
import { onMounted } from 'vue'
import { BTd, BTh } from 'bootstrap-vue-next'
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
        <BTh scope="col">{{ $t('reporting.netflow.cache.columns.flow') }}</BTh>
        <BTh scope="col">{{ $t('reporting.netflow.cache.columns.interface') }}</BTh>
        <BTh scope="col">{{ $t('reporting.netflow.cache.columns.destinations') }}</BTh>
        <BTh scope="col">{{ $t('reporting.netflow.cache.columns.sources') }}</BTh>
        <BTh scope="col">{{ $t('reporting.netflow.cache.columns.packets') }}</BTh>
      </template>
      <template #row="{ row }">
        <BTh
          scope="row"
          class="fw-normal"
          >{{ row.flow }}</BTh
        >
        <BTd>{{ row.interface }}</BTd>
        <BTd>{{ formatNumber(row.destinations) }}</BTd>
        <BTd>{{ formatNumber(row.sources) }}</BTd>
        <BTd>{{ formatNumber(row.packets) }}</BTd>
      </template>
    </ListTable>
  </ReportingPage>
</template>
