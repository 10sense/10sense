<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { BFormCheckbox } from 'bootstrap-vue-next'
import InterfaceBadge from '@/features/app/components/interfaces/InterfaceBadge.vue'
import { useNetworkInterfaceColors } from '@/features/app/components/interfaces/useNetworkInterfaceColors'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import ServicePage from '../../components/ServicePage.vue'
import { createPath, editPath, servicesPaths } from '../../paths'
import { relayStatus } from '../relayStatus'
import { useDhcRelayRelaysStore } from '../stores/relays'
import { useDhcRelayServiceStore } from '../stores/service'

/** The relays: which interface's DHCP requests go where, and whether each runs. */
const { list, toggle } = useDhcRelayRelaysStore()
const { apply } = useDhcRelayServiceStore()
onMounted(() => void list.load())

const interfaces = computed(() => [...new Set(list.rows.map((row) => row.interfaceName))].sort())
useNetworkInterfaceColors(interfaces)
</script>

<template>
  <ServicePage
    page="dhcpRelay"
    :error="list.error"
    :retry="list.load"
    :apply="apply"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('services.dhcp_relay.relays.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        />
      </template>
      <ActionError :action="toggle" />
      <ListTable
        :caption="$t('services.dhcp_relay.relays.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(servicesPaths.dhcpRelayRelays, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('services.dhcp_relay.relays.columns.enabled') }}</th>
          <th scope="col">{{ $t('services.dhcp_relay.relays.columns.interface') }}</th>
          <th scope="col">{{ $t('services.dhcp_relay.relays.columns.destination') }}</th>
          <th scope="col">{{ $t('services.dhcp_relay.relays.columns.agent_info') }}</th>
        </template>
        <template #row="{ row, to }">
          <td>
            <BFormCheckbox
              :model-value="row.enabled"
              switch
              :disabled="toggle.busy"
              :aria-label="$t('services.dhcp_relay.relays.toggle', { name: row.interfaceName })"
              @update:model-value="toggle.run(row.id, $event === true, row.interfaceName)"
            />
          </td>
          <th scope="row">
            <StatusDot :status="relayStatus(row.state)" />
            <RowLink :to="to"><InterfaceBadge :name="row.interfaceName" /></RowLink>
          </th>
          <td>{{ row.destination }}</td>
          <td>{{ row.agentInfo ? $t('common.yes') : $t('common.no') }}</td>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(servicesPaths.dhcpRelayRelays)">
          {{ $t('services.dhcp_relay.relays.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </ServicePage>
</template>
