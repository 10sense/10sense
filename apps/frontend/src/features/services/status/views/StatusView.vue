<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import EmptyState from '@/features/app/components/table/EmptyState.vue'
import ServiceControls from '@/features/app/components/ServiceControls.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import ServicePage from '../../components/ServicePage.vue'
import { serviceStatus } from '../serviceStatus'
import { useServicesStatusStore } from '../stores/services'

/** The firewall's services and whether each runs, with each one's start, restart and stop. */
const { list, command, controlOf } = useServicesStatusStore()
onMounted(() => void list.load())

const search = ref('')
/** The services whose name or description holds the search. */
const rows = computed(() => {
  const needle = search.value.trim().toLowerCase()
  return list.rows.filter((row) =>
    [row.name, row.description].some((text) => text.toLowerCase().includes(needle))
  )
})
</script>

<template>
  <ServicePage
    page="status"
    :error="list.error"
    :retry="list.load"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('services.status.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        >
          <SearchField v-model="search" />
        </TableToolbar>
      </template>
      <ActionError :action="command" />
      <ListTable
        :caption="$t('services.status.caption')"
        :rows="rows"
        :row-key="(row) => row.id"
        :loading="list.loading"
        header-hidden
      >
        <template #header>
          <th scope="col">{{ $t('services.status.columns.service') }}</th>
          <th scope="col">{{ $t('services.status.columns.description') }}</th>
          <th scope="col">
            <span class="d-sr-only">{{ $t('services.status.columns.actions') }}</span>
          </th>
        </template>
        <template #row="{ row }">
          <td
            role="rowheader"
            class="text-no-wrap"
          >
            <StatusDot :status="serviceStatus(row)" />
            {{ row.name }}
          </td>
          <td>{{ row.description }}</td>
          <td class="text-end">
            <ServiceControls
              class="justify-end"
              :control="controlOf(row)"
              :locked="row.locked"
              :name="row.description || row.name"
            />
          </td>
        </template>
        <template #empty>
          <EmptyState :text="$t('services.common.no_matches')" />
        </template>
      </ListTable>
    </TableContainer>
  </ServicePage>
</template>
