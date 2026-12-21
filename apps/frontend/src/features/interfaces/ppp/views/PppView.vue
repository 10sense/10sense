<script setup lang="ts">
import { onMounted } from 'vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { createPath, editPath, interfacesPaths } from '../../paths'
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
onMounted(() => void list.load())
</script>

<template>
  <TabPage
    :error="list.error"
    :retry="list.load"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('interfaces.ppp.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        />
      </template>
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
          <th scope="col">{{ $t('interfaces.ppp.columns.assigned') }}</th>
        </template>
        <template #row="{ row, to }">
          <th scope="row">
            <RowLink :to="to">{{ row.id }}</RowLink>
          </th>
          <td>{{ text.option('type', row.type) }}</td>
          <td class="text-break">{{ row.links }}</td>
          <td class="text-break">{{ row.description }}</td>
          <td>{{ row.assigned ?? '' }}</td>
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
