<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { BSpinner } from 'bootstrap-vue-next'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import { formatList } from '@/lib/format'
import ServicePage from '../../components/ServicePage.vue'
import { createPath, editPath, servicesPaths } from '../../paths'
import { enabledStatus } from '../../status'
import BlocklistTester from '../components/BlocklistTester.vue'
import UnboundGate from '../components/UnboundGate.vue'
import { useUnboundBlocklistsStore } from '../stores/blocklists'
import { useUnboundServiceStore } from '../stores/service'

/**
 * Blocklist policies: a bounded list the admin keeps. Applying downloads the
 * lists (`service/dnsbl`), which is also what "Update now" does.
 */
const { list } = useUnboundBlocklistsStore()
const { blocklists: apply, control: serviceControl } = useUnboundServiceStore()
/** The list has loaded on this visit. */
const loaded = ref(false)
/**
 * The firewall refuses to test until an enabled blocklist has been applied
 * (it tests against the data applying writes), so the tester waits for that.
 */
const canTest = computed(
  () => loaded.value && list.rows.some((row) => row.enabled) && !apply.pending
)
onMounted(async () => {
  await list.load()
  loaded.value = list.error === null
})
</script>

<template>
  <ServicePage
    page="unbound"
    :control="serviceControl"
    :error="list.error"
    :retry="list.load"
    :apply="apply"
  >
    <UnboundGate />
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('services.unbound.blocklists.empty') }}</template>
      <ListTable
        :caption="$t('services.unbound.blocklists.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(servicesPaths.unboundBlocklists, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('services.unbound.blocklists.columns.description') }}</th>
          <th scope="col">{{ $t('services.unbound.blocklists.columns.type') }}</th>
          <th scope="col">{{ $t('services.unbound.blocklists.columns.source_nets') }}</th>
        </template>
        <template #row="{ row, to }">
          <th scope="row">
            <StatusDot :status="enabledStatus(row.enabled)" />
            <RowLink :to="to">{{
              row.description || $t('services.unbound.blocklists.untitled')
            }}</RowLink>
          </th>
          <td>{{ row.types || '–' }}</td>
          <td>
            {{
              row.sourceNets.length > 0
                ? formatList(row.sourceNets)
                : $t('services.unbound.blocklists.all_sources')
            }}
          </td>
        </template>
      </ListTable>
      <template #actions>
        <v-btn
          color="primary"
          variant="outlined"
          :disabled="apply.applying || list.rows.length === 0"
          @click="apply.apply()"
        >
          <BSpinner
            v-if="apply.applying"
            small
            class="me-2"
          />
          {{ $t('services.unbound.blocklists.update') }}
        </v-btn>
      </template>
      <template #add>
        <AddButton :to="createPath(servicesPaths.unboundBlocklists)">
          {{ $t('services.unbound.blocklists.add') }}
        </AddButton>
      </template>
    </TableContainer>
    <BlocklistTester
      v-if="canTest"
      class="mt-4"
      :empty="false"
    />
  </ServicePage>
</template>
