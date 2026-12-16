<script setup lang="ts">
import { BBadge } from 'bootstrap-vue-next'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import type { ListSlice } from '@/store/slices'
import { createPath, editPath } from '../../paths'
import { enabledStatus } from '../../status'
import type { Server } from '../stores/servers'

/**
 * The servers queries are forwarded to, plainly or over TLS (badged "DoT"): a
 * bounded list the admin keeps, with its Add button below.
 */
defineProps<{
  list: ListSlice<Server>
  /** The list's route. */
  path: string
}>()
defineSlots<{
  /** Below the table, inside its frame: e.g. how the servers are chosen. */
  notice?(): unknown
}>()
</script>

<template>
  <TableContainer :empty="list.empty">
    <template #empty>{{ $t('services.unbound.servers.empty') }}</template>
    <ListTable
      :caption="$t('services.unbound.servers.caption')"
      :rows="list.rows"
      :row-key="(row) => row.id"
      :to="(row) => editPath(path, row.id)"
      :loading="list.loading"
    >
      <template #header>
        <th scope="col">{{ $t('services.unbound.servers.columns.server') }}</th>
        <th scope="col">{{ $t('services.unbound.servers.columns.port') }}</th>
        <th scope="col">{{ $t('services.unbound.servers.columns.domain') }}</th>
        <th scope="col">{{ $t('services.unbound.servers.columns.description') }}</th>
      </template>
      <template #row="{ row, to }">
        <th scope="row">
          <StatusDot :status="enabledStatus(row.enabled)" />
          <RowLink :to="to">{{ row.server }}</RowLink>
          <BBadge
            v-if="row.tls"
            variant="info"
            class="ms-2"
            :title="$t('services.unbound.servers.tls')"
            >{{ $t('services.unbound.servers.dot') }}</BBadge
          >
        </th>
        <td>{{ row.port || '–' }}</td>
        <td>{{ row.domain || $t('services.unbound.servers.all_domains') }}</td>
        <td>{{ row.description }}</td>
      </template>
    </ListTable>
    <slot name="notice" />
    <template #add>
      <AddButton :to="createPath(path)">
        {{ $t('services.unbound.servers.add') }}
      </AddButton>
    </template>
  </TableContainer>
</template>
