<script setup lang="ts">
import { onMounted } from 'vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import VpnPage from '../../components/VpnPage.vue'
import { createPath, editPath, vpnPaths } from '../../paths'
import { useOverridesStore } from '../stores/overrides'
import { useOpenvpnServiceStore } from '../stores/service'

/** Client specific overrides, by common name. */
const { list } = useOverridesStore()
const service = useOpenvpnServiceStore()

onMounted(() => void list.load())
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
        :row-enabled="(override) => override.enabled"
        :to="(override) => editPath(vpnPaths.openvpnOverrides, override.id)"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('vpn.openvpn_override.columns.common_name') }}</th>
          <th scope="col">{{ $t('vpn.openvpn_override.columns.description') }}</th>
          <th scope="col">{{ $t('vpn.openvpn_override.columns.tunnel_network') }}</th>
        </template>
        <template #row="{ row, to }">
          <th
            scope="row"
            class="text-no-wrap"
          >
            <RowLink
              :enabled="row.enabled"
              :to="to"
              >{{ row.commonName }}</RowLink
            >
          </th>
          <td>{{ row.description }}</td>
          <td>{{ row.tunnelNetwork }}</td>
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
