<script setup lang="ts">
import { onMounted } from 'vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faCheck } from '@fortawesome/free-solid-svg-icons'
import ListTable from '@/features/app/components/table/ListTable.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import TabbedPage from '../../components/TabbedPage.vue'
import { usePfsyncStore } from '../stores/pfsync'

/** The nodes pfsync shares state with, this firewall among them. */
const { list } = usePfsyncStore()
onMounted(() => void list.load())
</script>

<template>
  <TabbedPage
    page="vips"
    :error="list.error"
    :retry="list.load"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('interfaces.vips.pfsync.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        />
      </template>
      <ListTable
        :caption="$t('interfaces.vips.pfsync.caption')"
        :rows="list.rows"
        :row-key="(row) => row.hostId"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('interfaces.vips.pfsync.columns.host_id') }}</BTh>
          <BTh scope="col">{{ $t('interfaces.vips.pfsync.columns.this_node') }}</BTh>
        </template>
        <template #row="{ row }">
          <BTh scope="row">{{ row.hostId }}</BTh>
          <BTd>
            <FontAwesomeIcon
              v-if="row.self"
              :icon="faCheck"
              fixed-width
              aria-hidden="true"
            />
            <span class="visually-hidden">{{
              row.self ? $t('interfaces.vips.pfsync.yes') : $t('interfaces.vips.pfsync.no')
            }}</span>
          </BTd>
        </template>
      </ListTable>
    </TableContainer>
  </TabbedPage>
</template>
