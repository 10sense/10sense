<script setup lang="ts">
import { onMounted } from 'vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import ServicePage from '../../components/ServicePage.vue'
import { createPath, editPath, servicesPaths } from '../../paths'
import { useDhcRelayDestinationsStore } from '../stores/destinations'
import { useDhcRelayServiceStore } from '../stores/service'

/** The DHCP servers relays send requests to, in named groups. */
const { list } = useDhcRelayDestinationsStore()
const { apply } = useDhcRelayServiceStore()
onMounted(() => void list.load())
</script>

<template>
  <ServicePage
    page="dhcpRelay"
    :error="list.error"
    :retry="list.load"
    :apply="apply"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('services.dhcp_relay.destinations.empty') }}</template>
      <ListTable
        :caption="$t('services.dhcp_relay.destinations.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(servicesPaths.dhcpRelayDestinations, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('services.dhcp_relay.destinations.columns.name') }}</th>
          <th scope="col">{{ $t('services.dhcp_relay.destinations.columns.server') }}</th>
        </template>
        <template #row="{ row, to }">
          <th scope="row">
            <RowLink :to="to">{{ row.name }}</RowLink>
          </th>
          <td>{{ row.servers.join(', ') }}</td>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(servicesPaths.dhcpRelayDestinations)">
          {{ $t('services.dhcp_relay.destinations.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </ServicePage>
</template>
