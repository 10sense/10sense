<script setup lang="ts">
import { onMounted } from 'vue'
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
          <th scope="col">{{ $t('vpn.status.ipsec.fields.name') }}</th>
          <th scope="col">{{ $t('vpn.status.ipsec.fields.local_address') }}</th>
          <th scope="col">{{ $t('vpn.status.ipsec.fields.remote_address') }}</th>
          <th scope="col">{{ $t('vpn.status.ipsec.fields.version') }}</th>
          <th scope="col">{{ $t('vpn.status.ipsec.fields.time') }}</th>
        </template>
        <template #row="{ row, to: link }">
          <td
            role="rowheader"
            class="text-no-wrap"
          >
            <StatusDot :status="row.status" />
            <RowLink :to="link">{{ row.name }}</RowLink>
          </td>
          <td class="text-mono">{{ row.localAddress || '–' }}</td>
          <td class="text-mono">{{ row.remoteAddress || '–' }}</td>
          <td :class="{ 'text-warning': row.deprecated }">
            <template v-if="row.deprecated">{{
              $t('vpn.status.ipsec.version_deprecated', { version: row.version })
            }}</template>
            <template v-else>{{ row.version || '–' }}</template>
          </td>
          <td>{{ row.installed === null ? '–' : formatDateTime(row.installed) }}</td>
        </template>
      </ListTable>
    </TableContainer>
  </VpnPage>
</template>
