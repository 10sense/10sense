<script setup lang="ts">
import { onMounted } from 'vue'
import { BTd, BTh } from 'bootstrap-vue-next'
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
          <BTh scope="col">{{ $t('services.kea.dhcpv4.peers.columns.name') }}</BTh>
          <BTh scope="col">{{ $t('services.kea.dhcpv4.peers.columns.role') }}</BTh>
          <BTh scope="col">{{ $t('services.kea.dhcpv4.peers.columns.url') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh scope="row">
            <RowLink :to="to">{{ row.name }}</RowLink>
          </BTh>
          <BTd>{{ row.role }}</BTd>
          <BTd class="text-break">{{ row.url }}</BTd>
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
