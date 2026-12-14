<script setup lang="ts">
import { onMounted } from 'vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { formatDateTime } from '@/lib/format'
import VpnPage from '../../components/VpnPage.vue'
import { editPath, vpnPaths } from '../../paths'
import { useIpsecSessionsStore, type IpsecSession } from '../stores/ipsecSessions'

/** IPsec's connections, up or down: bounded by the configuration. */
const { list } = useIpsecSessionsStore()
onMounted(() => void list.load())

const to = (session: IpsecSession) => editPath(vpnPaths.statusIpsec, encodeURIComponent(session.id))
</script>

<template>
  <VpnPage
    page="status"
    :error="list.error"
    :retry="list.load"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('vpn.status.ipsec.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        />
      </template>
      <ListTable
        :caption="$t('vpn.status.ipsec.caption', { title: $t('vpn.status.title') })"
        :rows="list.rows"
        :row-key="(session) => session.id"
        :to="to"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('vpn.status.ipsec.fields.name') }}</BTh>
          <BTh scope="col">{{ $t('vpn.status.ipsec.fields.local_address') }}</BTh>
          <BTh scope="col">{{ $t('vpn.status.ipsec.fields.remote_address') }}</BTh>
          <BTh scope="col">{{ $t('vpn.status.ipsec.fields.version') }}</BTh>
          <BTh scope="col">{{ $t('vpn.status.ipsec.fields.time') }}</BTh>
        </template>
        <template #row="{ row, to: link }">
          <BTh
            scope="row"
            class="text-nowrap"
          >
            <StatusDot :status="row.status" />
            <RowLink :to="link">{{ row.name }}</RowLink>
          </BTh>
          <BTd class="font-monospace">{{ row.localAddress || '–' }}</BTd>
          <BTd class="font-monospace">{{ row.remoteAddress || '–' }}</BTd>
          <BTd :class="{ 'text-warning-emphasis': row.deprecated }">
            <template v-if="row.deprecated">{{
              $t('vpn.status.ipsec.version_deprecated', { version: row.version })
            }}</template>
            <template v-else>{{ row.version || '–' }}</template>
          </BTd>
          <BTd>{{ row.installed === null ? '–' : formatDateTime(row.installed) }}</BTd>
        </template>
      </ListTable>
    </TableContainer>
  </VpnPage>
</template>
