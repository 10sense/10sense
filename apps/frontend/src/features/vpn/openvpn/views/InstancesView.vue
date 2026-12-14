<script setup lang="ts">
import { onMounted } from 'vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import { msg } from '@shared/i18n/message'
import VpnPage from '../../components/VpnPage.vue'
import { createPath, editPath, vpnPaths } from '../../paths'
import { useInstancesStore, type Instance } from '../stores/instances'
import { useOpenvpnServiceStore } from '../stores/service'

/** OpenVPN servers and clients. */
const { list } = useInstancesStore()
const service = useOpenvpnServiceStore()

onMounted(() => void list.load())

const status = (instance: Instance) =>
  instance.enabled
    ? { severity: 'success' as const, label: msg('vpn.record_list.status.enabled') }
    : { severity: 'secondary' as const, label: msg('vpn.record_list.status.disabled') }
</script>

<template>
  <VpnPage
    page="openvpn"
    :error="list.error"
    :retry="list.load"
    :apply="service.apply"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('vpn.openvpn_instance.empty') }}</template>
      <ListTable
        :caption="$t('vpn.openvpn_instance.caption', { title: $t('vpn.openvpn.title') })"
        :rows="list.rows"
        :row-key="(instance) => instance.id"
        :to="(instance) => editPath(vpnPaths.openvpnInstances, instance.id)"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('vpn.openvpn_instance.columns.description') }}</BTh>
          <BTh scope="col">{{ $t('vpn.openvpn_instance.columns.role') }}</BTh>
          <BTh scope="col">{{ $t('vpn.openvpn_instance.columns.proto') }}</BTh>
          <BTh scope="col">{{ $t('vpn.openvpn_instance.columns.port') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh
            scope="row"
            class="text-nowrap"
          >
            <StatusDot :status="status(row)" />
            <RowLink :to="to">{{ row.description || row.id }}</RowLink>
          </BTh>
          <BTd>{{ row.roleLabel }}</BTd>
          <BTd>{{ row.proto }}</BTd>
          <BTd>{{ row.port }}</BTd>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(vpnPaths.openvpnInstances)">
          {{ $t('vpn.openvpn_instance.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </VpnPage>
</template>
