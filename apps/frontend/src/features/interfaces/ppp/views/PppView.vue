<script setup lang="ts">
import { onMounted } from 'vue'
import InterfaceBadge from '@/features/app/components/interfaces/InterfaceBadge.vue'
import { useNetworkInterfaceColors } from '@/features/app/components/interfaces/useNetworkInterfaceColors'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { createPath, editPath, interfacesPaths } from '../../paths'
import { useInterfacesStore } from '@/store/interfacesStore'
import { usePppListStore, type Ppp } from '../stores/ppps'

/**
 * The point-to-point links (legacy interfaces_ppps.php): PPPoE, PPTP, L2TP and
 * modems (PPP), each kind with its drawer. Interfaces › Assignments assigns an
 * interface to one.
 */
const { list } = usePppListStore()
/** A modem opens its own drawer. */
const rowPath = (row: Ppp) =>
  editPath(
    row.type === 'ppp' ? interfacesPaths.pointToPointModem : interfacesPaths.pointToPoint,
    row.id
  )
const text = useFieldText('interfaces.ppp')
/** The interface on a link, by its name (WAN, not wan) and in its colour on every page. */
const interfaces = useInterfacesStore()
useNetworkInterfaceColors([])
const interfaceName = (key: string) => interfaces.byId.get(key)?.name ?? key
onMounted(() => void list.load())
</script>

<template>
  <TabPage
    :error="list.error"
    :retry="list.load"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('interfaces.ppp.empty') }}</template>

      <ListTable
        :caption="$t('interfaces.ppp.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="rowPath"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('interfaces.ppp.columns.device') }}</th>
          <th scope="col">{{ $t('interfaces.ppp.columns.type') }}</th>
          <th scope="col">{{ $t('interfaces.ppp.columns.links') }}</th>
          <th scope="col">{{ $t('interfaces.ppp.columns.description') }}</th>
        </template>
        <template #row="{ row, to }">
          <th scope="row">
            <RowLink
              :to="to"
              class="mr-2"
              >{{ row.id }}</RowLink
            >

            <InterfaceBadge
              v-if="row.assigned"
              :name="interfaceName(row.assigned)"
            />
            <v-chip v-else>{{ $t('app.interfaces.unassigned') }}</v-chip>
          </th>
          <td>
            {{ text.option('type', row.type) }}
          </td>
          <td class="text-break">{{ row.links }}</td>
          <td class="text-break">{{ row.description }}</td>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(interfacesPaths.pointToPointModem)">
          {{ $t('interfaces.ppp.add_modem') }}
        </AddButton>
        <AddButton :to="createPath(interfacesPaths.pointToPoint)">
          {{ $t('interfaces.ppp.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </TabPage>
</template>
