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
import { useOverridesStore, type Override } from '../stores/overrides'
import { useOpenvpnServiceStore } from '../stores/service'

/** Client specific overrides, by common name. */
const { list } = useOverridesStore()
const service = useOpenvpnServiceStore()

onMounted(() => void list.load())

const status = (override: Override) =>
  override.enabled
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
      <template #empty>{{ $t('vpn.openvpn_override.empty') }}</template>
      <ListTable
        :caption="$t('vpn.openvpn_override.caption', { title: $t('vpn.openvpn.title') })"
        :rows="list.rows"
        :row-key="(override) => override.id"
        :to="(override) => editPath(vpnPaths.openvpnOverrides, override.id)"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('vpn.openvpn_override.columns.common_name') }}</BTh>
          <BTh scope="col">{{ $t('vpn.openvpn_override.columns.description') }}</BTh>
          <BTh scope="col">{{ $t('vpn.openvpn_override.columns.tunnel_network') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh
            scope="row"
            class="text-nowrap"
          >
            <StatusDot :status="status(row)" />
            <RowLink :to="to">{{ row.commonName }}</RowLink>
          </BTh>
          <BTd>{{ row.description }}</BTd>
          <BTd>{{ row.tunnelNetwork }}</BTd>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(vpnPaths.openvpnOverrides)">
          {{ $t('vpn.openvpn_override.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </VpnPage>
</template>
