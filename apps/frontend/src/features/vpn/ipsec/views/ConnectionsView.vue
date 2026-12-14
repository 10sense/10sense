<script setup lang="ts">
import { onMounted } from 'vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import EnableSwitch from '../../components/EnableSwitch.vue'
import VpnPage from '../../components/VpnPage.vue'
import { enabledStatus } from '../../enabledStatus'
import { createPath, editPath, vpnPaths } from '../../paths'
import { useIpsecServiceStore } from '../stores/service'
import { useConnectionsStore } from '../stores/connections'

/** IPsec connections; their authentication and children open from the connection. */
const { list } = useConnectionsStore()
const service = useIpsecServiceStore()

onMounted(() => void list.load())
</script>

<template>
  <VpnPage
    page="ipsec"
    :error="list.error"
    :retry="list.load"
    :apply="service.apply"
  >
    <template #actions>
      <EnableSwitch
        id="ipsec-enabled"
        :slice="service.enabled"
        :label="$t('vpn.service.enable_ipsec')"
      />
    </template>
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('vpn.ipsec_connection.empty') }}</template>
      <ListTable
        :caption="$t('vpn.ipsec_connection.caption', { title: $t('vpn.ipsec.title') })"
        :rows="list.rows"
        :row-key="(connection) => connection.id"
        :to="(connection) => editPath(vpnPaths.ipsecConnections, connection.id)"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('vpn.ipsec_connection.columns.description') }}</BTh>
          <BTh scope="col">{{ $t('vpn.ipsec_connection.columns.local_addrs') }}</BTh>
          <BTh scope="col">{{ $t('vpn.ipsec_connection.columns.remote_addrs') }}</BTh>
          <BTh scope="col">{{ $t('vpn.ipsec_connection.columns.version') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh
            scope="row"
            class="text-nowrap"
          >
            <StatusDot :status="enabledStatus(row.enabled)" />
            <RowLink :to="to">{{ row.description || row.id }}</RowLink>
          </BTh>
          <BTd>{{ row.localAddrs }}</BTd>
          <BTd>{{ row.remoteAddrs }}</BTd>
          <BTd>{{ row.version }}</BTd>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(vpnPaths.ipsecConnections)">
          {{ $t('vpn.ipsec_connection.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </VpnPage>
</template>
