<script setup lang="ts">
import { useId } from 'vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import ListTable from '@/features/app/components/table/ListTable.vue'
import { useMemoryStore } from '../../stores/activity/memory'
import MemoryValue from './MemoryValue.vue'

/** The kernel's UMA zones, from the same answer as the memory types. Read only, so there is no drawer and no row is the open one
 * (a zone and a type can share a name). */
const store = useMemoryStore()
const titleId = useId()
</script>

<template>
  <section
    class="mt-4"
    :aria-labelledby="titleId"
  >
    <h2
      :id="titleId"
      class="h6"
    >
      {{ $t('settings.activity.statistics.zones.title') }}
    </h2>
    <ListTable
      :caption="$t('settings.activity.statistics.zones.caption')"
      :rows="store.zones"
      :row-key="(row) => row.id"
      :loading="store.list.loading"
      :is-current="() => false"
      :empty-text="$t('settings.activity.statistics.zones.empty')"
    >
      <template #header>
        <BTh scope="col">{{ $t('settings.activity.statistics.zones.columns.zone') }}</BTh>
        <BTh scope="col">{{ $t('settings.activity.statistics.zones.columns.item_size') }}</BTh>
        <BTh scope="col">{{ $t('settings.activity.statistics.zones.columns.limit') }}</BTh>
        <BTh scope="col">{{ $t('settings.activity.statistics.zones.columns.used') }}</BTh>
        <BTh scope="col">{{ $t('settings.activity.statistics.zones.columns.free') }}</BTh>
        <BTh scope="col">{{ $t('settings.activity.statistics.zones.columns.requests') }}</BTh>
        <BTh scope="col">{{ $t('settings.activity.statistics.zones.columns.failures') }}</BTh>
      </template>
      <template #row="{ row }">
        <BTh scope="row">{{ row.name || '–' }}</BTh>
        <BTd><MemoryValue :value="row.itemSize" /></BTd>
        <BTd><MemoryValue :value="row.limit" /></BTd>
        <BTd><MemoryValue :value="row.used" /></BTd>
        <BTd><MemoryValue :value="row.free" /></BTd>
        <BTd><MemoryValue :value="row.requests" /></BTd>
        <BTd><MemoryValue :value="row.failures" /></BTd>
      </template>
    </ListTable>
  </section>
</template>
