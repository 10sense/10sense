<script setup lang="ts">
import { useId } from 'vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import { useMemoryStore } from '../stores/memory'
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
      class="text-title-medium"
    >
      {{ $t('settings.activity.statistics.zones.title') }}
    </h2>
    <TableContainer :empty="store.zones.length === 0">
      <template #empty>{{ $t('settings.activity.statistics.zones.empty') }}</template>
      <ListTable
        :caption="$t('settings.activity.statistics.zones.caption')"
        :rows="store.zones"
        :row-key="(row) => row.id"
        :loading="store.list.loading"
        :is-current="() => false"
      >
        <template #header>
          <th scope="col">{{ $t('settings.activity.statistics.zones.columns.zone') }}</th>
          <th scope="col">{{ $t('settings.activity.statistics.zones.columns.item_size') }}</th>
          <th scope="col">{{ $t('settings.activity.statistics.zones.columns.limit') }}</th>
          <th scope="col">{{ $t('settings.activity.statistics.zones.columns.used') }}</th>
          <th scope="col">{{ $t('settings.activity.statistics.zones.columns.free') }}</th>
          <th scope="col">{{ $t('settings.activity.statistics.zones.columns.requests') }}</th>
          <th scope="col">{{ $t('settings.activity.statistics.zones.columns.failures') }}</th>
        </template>
        <template #row="{ row }">
          <th scope="row">{{ row.name || '–' }}</th>
          <td><MemoryValue :value="row.itemSize" /></td>
          <td><MemoryValue :value="row.limit" /></td>
          <td><MemoryValue :value="row.used" /></td>
          <td><MemoryValue :value="row.free" /></td>
          <td><MemoryValue :value="row.requests" /></td>
          <td><MemoryValue :value="row.failures" /></td>
        </template>
      </ListTable>
    </TableContainer>
  </section>
</template>
