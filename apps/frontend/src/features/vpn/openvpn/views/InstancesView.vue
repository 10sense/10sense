<script setup lang="ts">
import { onMounted } from 'vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import VpnPage from '../../components/VpnPage.vue'
import { createPath, editPath, vpnPaths } from '../../paths'
import { useInstancesStore } from '../stores/instances'
import { useOpenvpnServiceStore } from '../stores/service'

/** OpenVPN servers and clients. */
const { list } = useInstancesStore()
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
      <template #empty>{{ $t('vpn.openvpn_instance.empty') }}</template>
      <ListTable
        :caption="$t('vpn.openvpn_instance.caption', { title: $t('vpn.openvpn.title') })"
        :rows="list.rows"
        :row-key="(instance) => instance.id"
        :row-enabled="(instance) => instance.enabled"
        :to="(instance) => editPath(vpnPaths.openvpnInstances, instance.id)"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('vpn.openvpn_instance.columns.description') }}</th>
          <th scope="col">{{ $t('vpn.openvpn_instance.columns.role') }}</th>
          <th scope="col">{{ $t('vpn.openvpn_instance.columns.proto') }}</th>
          <th scope="col">{{ $t('vpn.openvpn_instance.columns.port') }}</th>
        </template>
        <template #row="{ row, to }">
          <th
            scope="row"
            class="text-no-wrap"
          >
            <RowLink
              :enabled="row.enabled"
              :to="to"
              >{{ row.description || row.id }}</RowLink
            >
          </th>
          <td>{{ row.roleLabel }}</td>
          <td>{{ row.proto }}</td>
          <td>{{ row.port }}</td>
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
