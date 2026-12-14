<script setup lang="ts">
import { onMounted } from 'vue'
import { BAlert, BTd, BTh } from 'bootstrap-vue-next'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faCircleInfo, faPlay, faXmark } from '@fortawesome/free-solid-svg-icons'
import ListTable from '@/features/app/components/table/ListTable.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import TabbedPage from '../../components/TabbedPage.vue'
import CarpControls from '../components/CarpControls.vue'
import { useVipStatusStore, type VipStatus } from '../stores/vipStatus'

/** The CARP state of each address with a VHID, as Diagnostics' Virtual IPs status. */
const store = useVipStatusStore()
const { list } = store
onMounted(() => void list.load())

/** Upstream's status icons; the firewall's text names the status. */
function iconOf(row: VipStatus) {
  if (row.status === 'MASTER') return { icon: faPlay, class: 'text-success' }
  if (row.status === 'BACKUP') return { icon: faPlay, class: 'text-secondary' }
  if (row.status === 'DISABLED') return { icon: faXmark, class: 'text-danger' }
  return { icon: faCircleInfo, class: 'text-secondary' }
}
</script>

<template>
  <TabbedPage
    page="vips"
    :error="list.error"
    :retry="list.load"
  >
    <BAlert
      :model-value="store.message !== ''"
      variant="warning"
    >
      {{ store.message }}
    </BAlert>
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('interfaces.vips.status.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        />
      </template>
      <ListTable
        :caption="$t('interfaces.vips.status.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('interfaces.vips.status.columns.interface') }}</BTh>
          <BTh scope="col">{{ $t('interfaces.vips.status.columns.vhid') }}</BTh>
          <BTh scope="col">{{ $t('interfaces.vips.status.columns.address') }}</BTh>
          <BTh scope="col">{{ $t('interfaces.vips.status.columns.status') }}</BTh>
        </template>
        <template #row="{ row }">
          <BTh scope="row">{{ row.interfaceName }}</BTh>
          <BTd>{{ row.vhid }}</BTd>
          <BTd class="text-break">{{ row.address }}</BTd>
          <BTd>
            <FontAwesomeIcon
              :icon="iconOf(row).icon"
              :class="iconOf(row).class"
              fixed-width
              aria-hidden="true"
            />
            {{ row.statusText }}
          </BTd>
        </template>
      </ListTable>
    </TableContainer>
    <CarpControls class="mt-3" />
  </TabbedPage>
</template>
