<script setup lang="ts">
import { onMounted } from 'vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import VpnPage from '../../components/VpnPage.vue'
import { createPath, editPath, vpnPaths } from '../../paths'
import { useOpenvpnServiceStore } from '../stores/service'
import { useStaticKeysStore } from '../stores/staticKeys'

/** Static keys for tls-auth and tls-crypt; the keys themselves stay in the drawer. */
const { list } = useStaticKeysStore()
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
      <template #empty>{{ $t('vpn.openvpn_static_key.empty') }}</template>
      <ListTable
        :caption="$t('vpn.openvpn_static_key.caption', { title: $t('vpn.openvpn.title') })"
        :rows="list.rows"
        :row-key="(key) => key.id"
        :to="(key) => editPath(vpnPaths.openvpnStaticKeys, key.id)"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('vpn.openvpn_static_key.columns.description') }}</BTh>
          <BTh scope="col">{{ $t('vpn.openvpn_static_key.columns.mode') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh scope="row">
            <RowLink :to="to">{{ row.description }}</RowLink>
          </BTh>
          <BTd>{{ row.mode }}</BTd>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(vpnPaths.openvpnStaticKeys)">
          {{ $t('vpn.openvpn_static_key.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </VpnPage>
</template>
