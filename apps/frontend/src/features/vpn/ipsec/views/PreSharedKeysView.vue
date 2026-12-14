<script setup lang="ts">
import { onMounted } from 'vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import EnableSwitch from '../../components/EnableSwitch.vue'
import VpnPage from '../../components/VpnPage.vue'
import { createPath, editPath, vpnPaths } from '../../paths'
import { useIpsecServiceStore } from '../stores/service'
import { usePreSharedKeysStore } from '../stores/preSharedKeys'

/** Pre-shared keys by identity; the keys themselves stay in the drawer. */
const { list } = usePreSharedKeysStore()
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
      <template #empty>{{ $t('vpn.ipsec_psk.empty') }}</template>
      <ListTable
        :caption="$t('vpn.ipsec_psk.caption', { title: $t('vpn.ipsec.title') })"
        :rows="list.rows"
        :row-key="(key) => key.id"
        :to="(key) => editPath(vpnPaths.ipsecPsks, key.id)"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('vpn.ipsec_psk.columns.ident') }}</BTh>
          <BTh scope="col">{{ $t('vpn.ipsec_psk.columns.remote_ident') }}</BTh>
          <BTh scope="col">{{ $t('vpn.ipsec_psk.columns.key_type') }}</BTh>
          <BTh scope="col">{{ $t('vpn.ipsec_psk.columns.description') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh scope="row">
            <RowLink :to="to">{{ row.ident }}</RowLink>
          </BTh>
          <BTd>{{ row.remoteIdent }}</BTd>
          <BTd>{{ row.keyType }}</BTd>
          <BTd>{{ row.description }}</BTd>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(vpnPaths.ipsecPsks)">
          {{ $t('vpn.ipsec_psk.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </VpnPage>
</template>
