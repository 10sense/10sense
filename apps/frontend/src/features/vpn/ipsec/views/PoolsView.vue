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
import { usePoolsStore } from '../stores/pools'

/** Address pools for road warriors. */
const { list } = usePoolsStore()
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
      <template #empty>{{ $t('vpn.ipsec_pool.empty') }}</template>
      <ListTable
        :caption="$t('vpn.ipsec_pool.caption', { title: $t('vpn.ipsec.title') })"
        :rows="list.rows"
        :row-key="(pool) => pool.id"
        :to="(pool) => editPath(vpnPaths.ipsecPools, pool.id)"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('vpn.ipsec_pool.columns.name') }}</th>
          <th scope="col">{{ $t('vpn.ipsec_pool.columns.addrs') }}</th>
          <th scope="col">{{ $t('vpn.ipsec_pool.columns.dns') }}</th>
        </template>
        <template #row="{ row, to }">
          <th
            scope="row"
            class="text-no-wrap"
          >
            <StatusDot :status="enabledStatus(row.enabled)" />
            <RowLink :to="to">{{ row.name }}</RowLink>
          </th>
          <td>{{ row.addrs }}</td>
          <td>{{ row.dns }}</td>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(vpnPaths.ipsecPools)">
          {{ $t('vpn.ipsec_pool.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </VpnPage>
</template>
