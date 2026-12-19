<script setup lang="ts">
import { onMounted } from 'vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { formatBytes } from '@/lib/format'
import VpnPage from '../../components/VpnPage.vue'
import { editPath, vpnPaths } from '../../paths'
import { useSadStore, type SadEntry } from '../stores/sad'

/** The security associations the kernel holds: what the tunnels that are up use. */
const { list } = useSadStore()
onMounted(() => void list.load())

const to = (entry: SadEntry) => editPath(vpnPaths.ipsecSad, entry.id)
</script>

<template>
  <VpnPage
    page="ipsecDatabases"
    :error="list.error"
    :retry="list.load"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('vpn.ipsec_databases.sad.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        />
      </template>
      <ListTable
        :caption="$t('vpn.ipsec_databases.sad.caption')"
        :rows="list.rows"
        :row-key="(entry) => entry.id"
        :to="to"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('vpn.ipsec_databases.sad.fields.spi') }}</th>
          <th scope="col">{{ $t('vpn.ipsec_databases.sad.fields.protocol') }}</th>
          <th scope="col">{{ $t('vpn.ipsec_databases.fields.source') }}</th>
          <th scope="col">{{ $t('vpn.ipsec_databases.fields.destination') }}</th>
          <th scope="col">{{ $t('vpn.ipsec_databases.sad.fields.encryption') }}</th>
          <th scope="col">{{ $t('vpn.ipsec_databases.sad.fields.authentication') }}</th>
          <th scope="col">{{ $t('vpn.ipsec_databases.sad.fields.bytes') }}</th>
          <th scope="col">{{ $t('vpn.ipsec_databases.fields.reqid') }}</th>
          <th scope="col">{{ $t('vpn.ipsec_databases.fields.connection') }}</th>
        </template>
        <template #row="{ row, to: link }">
          <th
            scope="row"
            class="text-no-wrap text-mono"
          >
            <RowLink :to="link">{{ row.spi }}</RowLink>
          </th>
          <td class="text-uppercase">{{ row.protocol || '–' }}</td>
          <td class="text-mono">{{ row.source || '–' }}</td>
          <td class="text-mono">{{ row.destination || '–' }}</td>
          <td>{{ row.encryption || '–' }}</td>
          <td>{{ row.authentication || '–' }}</td>
          <td class="text-no-wrap">{{ row.bytes === null ? '–' : formatBytes(row.bytes) }}</td>
          <td>{{ row.tunnel.reqid || '–' }}</td>
          <td>{{ row.tunnel.phase1 || '–' }}</td>
        </template>
      </ListTable>
    </TableContainer>
  </VpnPage>
</template>
