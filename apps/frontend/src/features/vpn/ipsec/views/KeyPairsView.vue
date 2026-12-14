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
import { useKeyPairsStore } from '../stores/keyPairs'

/** Key pairs for public key authentication; the keys themselves stay in the drawer. */
const { list } = useKeyPairsStore()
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
      <template #empty>{{ $t('vpn.ipsec_key_pair.empty') }}</template>
      <ListTable
        :caption="$t('vpn.ipsec_key_pair.caption', { title: $t('vpn.ipsec.title') })"
        :rows="list.rows"
        :row-key="(pair) => pair.id"
        :to="(pair) => editPath(vpnPaths.ipsecKeyPairs, pair.id)"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('vpn.ipsec_key_pair.columns.name') }}</BTh>
          <BTh scope="col">{{ $t('vpn.ipsec_key_pair.columns.key_type') }}</BTh>
          <BTh scope="col">{{ $t('vpn.ipsec_key_pair.columns.key_size') }}</BTh>
          <BTh scope="col">{{ $t('vpn.ipsec_key_pair.columns.key_fingerprint') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh scope="row">
            <RowLink :to="to">{{ row.name }}</RowLink>
          </BTh>
          <BTd>{{ row.keyType }}</BTd>
          <BTd>{{ row.keySize }}</BTd>
          <BTd>{{ row.keyFingerprint }}</BTd>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(vpnPaths.ipsecKeyPairs)">
          {{ $t('vpn.ipsec_key_pair.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </VpnPage>
</template>
