<script setup lang="ts">
import { onMounted } from 'vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import TabbedPage from '../../components/TabbedPage.vue'
import { usePfsyncStore } from '../stores/pfsync'
import { mdiCheck } from '@mdi/js'

/** The nodes pfsync shares state with, this firewall among them. */
const { list } = usePfsyncStore()
onMounted(() => void list.load())
</script>

<template>
  <TabbedPage
    page="vips"
    :error="list.error"
    :retry="list.load"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('interfaces.vips.pfsync.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        />
      </template>
      <ListTable
        :caption="$t('interfaces.vips.pfsync.caption')"
        :rows="list.rows"
        :row-key="(row) => row.hostId"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('interfaces.vips.pfsync.columns.host_id') }}</th>
          <th scope="col">{{ $t('interfaces.vips.pfsync.columns.this_node') }}</th>
        </template>
        <template #row="{ row }">
          <td role="rowheader">{{ row.hostId }}</td>
          <td>
            <v-icon
              v-if="row.self"
              :icon="mdiCheck"
              aria-hidden="true"
            />
            <span class="d-sr-only">{{
              row.self ? $t('interfaces.vips.pfsync.yes') : $t('interfaces.vips.pfsync.no')
            }}</span>
          </td>
        </template>
      </ListTable>
    </TableContainer>
  </TabbedPage>
</template>
