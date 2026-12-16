<script setup lang="ts">
import { onMounted } from 'vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { createPath, editPath, interfacesPaths } from '../../paths'
import TabbedPage from '../../components/TabbedPage.vue'
import { useVxlanStore } from '../stores/vxlan'

/** The VXLAN tunnels. */
const { list, apply } = useVxlanStore()
onMounted(() => void list.load())
</script>

<template>
  <TabbedPage
    page="tunnels"
    :error="list.error"
    :retry="list.load"
    :apply="apply"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('interfaces.tunnels.vxlan.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        />
      </template>
      <ListTable
        :caption="$t('interfaces.tunnels.vxlan.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(interfacesPaths.vxlan, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('interfaces.tunnels.vxlan.columns.device') }}</th>
          <th scope="col">{{ $t('interfaces.tunnels.vxlan.columns.vni') }}</th>
          <th scope="col">{{ $t('interfaces.tunnels.vxlan.columns.source_address') }}</th>
        </template>
        <template #row="{ row, to }">
          <th scope="row">
            <RowLink :to="to">{{ row.device }}</RowLink>
          </th>
          <td class="text-break">{{ row.vni }}</td>
          <td class="text-break">{{ row.sourceAddress }}</td>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(interfacesPaths.vxlan)">
          {{ $t('interfaces.tunnels.vxlan.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </TabbedPage>
</template>
