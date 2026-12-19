<script setup lang="ts">
import { onMounted } from 'vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import VpnPage from '../../components/VpnPage.vue'
import { createPath, editPath, vpnPaths } from '../../paths'
import { useManualSpdsStore, type ManualSpd } from '../stores/manualSpds'

/**
 * Manual policies (manual SPD entries), installed on a child SA as it comes up. Those the
 * firewall makes from other settings are listed but not opened.
 */
const { list } = useManualSpdsStore()

onMounted(() => void list.load())

const to = (spd: ManualSpd) =>
  spd.generated ? undefined : editPath(vpnPaths.ipsecManualSpds, spd.id)
</script>

<template>
  <VpnPage
    page="ipsec"
    :error="list.error"
    :retry="list.load"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('vpn.ipsec_manual_spd.empty') }}</template>
      <ListTable
        :caption="$t('vpn.ipsec_manual_spd.caption', { title: $t('vpn.ipsec.title') })"
        :rows="list.rows"
        :row-key="(spd) => spd.id"
        :row-enabled="(spd) => spd.enabled"
        :to="to"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('vpn.ipsec_manual_spd.columns.source') }}</th>
          <th scope="col">{{ $t('vpn.ipsec_manual_spd.columns.destination') }}</th>
          <th scope="col">{{ $t('vpn.ipsec_manual_spd.columns.reqid') }}</th>
          <th scope="col">{{ $t('vpn.ipsec_manual_spd.columns.child') }}</th>
          <th scope="col">{{ $t('vpn.ipsec_manual_spd.columns.description') }}</th>
        </template>
        <template #row="{ row, to: link }">
          <th
            scope="row"
            class="text-no-wrap text-mono"
          >
            <RowLink
              v-if="link"
              :enabled="row.enabled"
              :to="link"
              >{{ row.source }}</RowLink
            >
            <template v-else>{{ row.source }}</template>
          </th>
          <td class="text-mono">{{ row.destination || '–' }}</td>
          <td>{{ row.reqid || '–' }}</td>
          <td>{{ row.child || '–' }}</td>
          <td>
            {{ row.description }}
            <v-tooltip
              v-if="row.generated"
              :text="$t('vpn.ipsec_manual_spd.generated_hint')"
              location="top"
            >
              <template #activator="{ props: activator }">
                <!-- Focusable, so that the hint also opens from the keyboard. -->
                <v-chip
                  v-bind="activator"
                  size="x-small"
                  class="ms-1"
                  tabindex="0"
                  >{{ $t('vpn.ipsec_manual_spd.generated') }}</v-chip
                >
              </template>
            </v-tooltip>
          </td>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(vpnPaths.ipsecManualSpds)">
          {{ $t('vpn.ipsec_manual_spd.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </VpnPage>
</template>
