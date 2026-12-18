<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { mdiTestTube, mdiUpdate } from '@mdi/js'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ApplyButton from '@/features/app/reconfigure/ApplyButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import { formatList } from '@/lib/format'
import ServicePage from '../../components/ServicePage.vue'
import { createPath, editPath, servicesPaths } from '../../paths'
import UnboundGate from '../components/UnboundGate.vue'
import { useUnboundBlocklistsStore } from '../stores/blocklists'
import { useUnboundServiceStore } from '../stores/service'

/**
 * Blocklist policies: a bounded list the admin keeps. Applying downloads the
 * lists (`service/dnsbl`), which is also what "Update now" does.
 */
const { list } = useUnboundBlocklistsStore()
const { blocklists: apply } = useUnboundServiceStore()
/** The list has loaded on this visit. */
const loaded = ref(false)
/**
 * The firewall refuses to test until an enabled blocklist has been applied
 * (it tests against the data applying writes), so Test waits for that.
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
    :error="list.error"
    :retry="list.load"
  >
    <UnboundGate />
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('services.unbound.blocklists.empty') }}</template>
      <ListTable
        :caption="$t('services.unbound.blocklists.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :row-enabled="(row) => row.enabled"
        :to="(row) => editPath(servicesPaths.unboundBlocklists, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('services.unbound.blocklists.columns.description') }}</th>
          <th scope="col">{{ $t('services.unbound.blocklists.columns.type') }}</th>
          <th scope="col">{{ $t('services.unbound.blocklists.columns.source_nets') }}</th>
        </template>
        <template #row="{ row, to }">
          <td role="rowheader">
            <RowLink
              :enabled="row.enabled"
              :to="to"
              >{{ row.description || $t('services.unbound.blocklists.untitled') }}</RowLink
            >
          </td>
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
      <!-- Add first, then the actions on the whole list; those only once there is a list. -->
      <template #add>
        <AddButton :to="createPath(servicesPaths.unboundBlocklists)">
          {{ $t('services.unbound.blocklists.add') }}
        </AddButton>
        <template v-if="list.empty === false">
          <!-- "Update now" is the apply of the blocklists, which downloads them. -->
          <ApplyButton
            source="apply:unbound-dnsbl"
            color="primary"
            variant="outlined"
          >
            <v-icon
              :icon="mdiUpdate"
              start
            />
            {{ $t('services.unbound.blocklists.update') }}
          </ApplyButton>
          <!-- The firewall tests against what applying wrote: not before an enabled blocklist is applied. -->
          <v-btn
            color="primary"
            variant="outlined"
            :prepend-icon="mdiTestTube"
            :to="servicesPaths.unboundBlocklistTest"
            :disabled="!canTest"
          >
            {{ $t('services.unbound.blocklists.test') }}
          </v-btn>
        </template>
      </template>
    </TableContainer>
  </ServicePage>
</template>
