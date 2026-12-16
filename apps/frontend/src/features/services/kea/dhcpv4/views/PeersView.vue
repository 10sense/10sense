<script setup lang="ts">
import { onMounted } from 'vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import ServicePage from '../../../components/ServicePage.vue'
import { createPath, editPath, servicesPaths } from '../../../paths'
import { useKeaServiceStore } from '../../stores/service'
import Dhcpv4Gate from '../components/Dhcpv4Gate.vue'
import { useKeaPeers4Store } from '../stores/peers'

/** The servers of a high-availability pair; one of them is this firewall. */
const { list } = useKeaPeers4Store()
const { apply, control } = useKeaServiceStore()
onMounted(() => void list.load())
</script>

<template>
  <ServicePage
    page="keaDhcpv4"
    :control="control"
    :error="list.error"
    :retry="list.load"
    :apply="apply"
  >
    <Dhcpv4Gate records />
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('services.kea.dhcpv4.peers.empty') }}</template>
      <ListTable
        :caption="$t('services.kea.dhcpv4.peers.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(servicesPaths.keaDhcpv4Peers, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('services.kea.dhcpv4.peers.columns.name') }}</th>
          <th scope="col">{{ $t('services.kea.dhcpv4.peers.columns.role') }}</th>
          <th scope="col">{{ $t('services.kea.dhcpv4.peers.columns.url') }}</th>
        </template>
        <template #row="{ row, to }">
          <th scope="row">
            <RowLink :to="to">{{ row.name }}</RowLink>
          </th>
          <td>{{ row.role }}</td>
          <td class="text-break">{{ row.url }}</td>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(servicesPaths.keaDhcpv4Peers)">
          {{ $t('services.kea.dhcpv4.peers.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </ServicePage>
</template>
