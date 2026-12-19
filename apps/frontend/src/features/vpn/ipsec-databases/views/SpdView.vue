<script setup lang="ts">
import { onMounted } from 'vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import VpnPage from '../../components/VpnPage.vue'
import { editPath, vpnPaths } from '../../paths'
import { useSpdStore, type SpdEntry } from '../stores/spd'
import DirectionLabel from '../components/DirectionLabel.vue'

/** The security policies the kernel holds: which traffic goes through IPsec. */
const { list } = useSpdStore()
onMounted(() => void list.load())

const to = (entry: SpdEntry) => editPath(vpnPaths.ipsecSpd, entry.id)
</script>

<template>
  <VpnPage
    page="ipsecDatabases"
    :error="list.error"
    :retry="list.load"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('vpn.ipsec_databases.spd.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        />
      </template>
      <ListTable
        :caption="$t('vpn.ipsec_databases.spd.caption')"
        :rows="list.rows"
        :row-key="(entry) => entry.id"
        :to="to"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('vpn.ipsec_databases.fields.source') }}</th>
          <th scope="col">{{ $t('vpn.ipsec_databases.fields.destination') }}</th>
          <th scope="col">{{ $t('vpn.ipsec_databases.spd.fields.direction') }}</th>
          <th scope="col">{{ $t('vpn.ipsec_databases.spd.fields.protocol') }}</th>
          <th scope="col">{{ $t('vpn.ipsec_databases.spd.fields.endpoints') }}</th>
          <th scope="col">{{ $t('vpn.ipsec_databases.fields.reqid') }}</th>
          <th scope="col">{{ $t('vpn.ipsec_databases.fields.connection') }}</th>
        </template>
        <template #row="{ row, to: link }">
          <th
            scope="row"
            class="text-no-wrap text-mono"
          >
            <RowLink :to="link">{{ row.source || '–' }}</RowLink>
          </th>
          <td class="text-mono">{{ row.destination || '–' }}</td>
          <td><DirectionLabel :direction="row.direction" /></td>
          <td class="text-uppercase">{{ row.protocol || '–' }}</td>
          <td class="text-mono text-no-wrap">{{ row.endpoints.join(' → ') || '–' }}</td>
          <td>{{ row.tunnel.reqid || '–' }}</td>
          <td>{{ row.tunnel.phase1 || '–' }}</td>
        </template>
      </ListTable>
    </TableContainer>
  </VpnPage>
</template>
