<script setup lang="ts">
import { onMounted } from 'vue'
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
import { useVtisStore } from '../stores/vtis'

/** Virtual tunnel interfaces for route-based IPsec. */
const { list } = useVtisStore()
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
      <template #empty>{{ $t('vpn.ipsec_vti.empty') }}</template>
      <ListTable
        :caption="$t('vpn.ipsec_vti.caption', { title: $t('vpn.ipsec.title') })"
        :rows="list.rows"
        :row-key="(vti) => vti.id"
        :to="(vti) => editPath(vpnPaths.ipsecVtis, vti.id)"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('vpn.ipsec_vti.columns.description') }}</th>
          <th scope="col">{{ $t('vpn.ipsec_vti.columns.reqid') }}</th>
          <th scope="col">{{ $t('vpn.ipsec_vti.columns.local') }}</th>
          <th scope="col">{{ $t('vpn.ipsec_vti.columns.remote') }}</th>
        </template>
        <template #row="{ row, to }">
          <th
            scope="row"
            class="text-no-wrap"
          >
            <StatusDot :status="enabledStatus(row.enabled)" />
            <RowLink :to="to">{{ row.description || row.reqid }}</RowLink>
          </th>
          <td>{{ row.reqid }}</td>
          <td>{{ row.local }}</td>
          <td>{{ row.remote }}</td>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(vpnPaths.ipsecVtis)">
          {{ $t('vpn.ipsec_vti.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </VpnPage>
</template>
