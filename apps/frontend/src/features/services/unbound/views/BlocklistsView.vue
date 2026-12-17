<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { mdiTestTube, mdiUpdate } from '@mdi/js'
import AddButton from '@/features/app/components/table/AddButton.vue'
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
const { blocklists: apply, control: serviceControl } = useUnboundServiceStore()
/** The list has loaded on this visit. */
const loaded = ref(false)
/**
 * The firewall refuses to test until an enabled blocklist has been applied
 * (it tests against the data applying writes), so Test waits for that.
 */
const canTest = computed(
  () => loaded.value && list.rows.some((row) => row.enabled) && !apply.pending
)
/**
 * "Update now" runs the apply, as the pending-changes button does: it shows
 * its own progress only, and waits while that button's apply runs.
 */
const updating = ref(false)
async function update() {
  updating.value = true
  try {
    await apply.apply()
  } finally {
    updating.value = false
  }
}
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
          <th scope="row">
            <RowLink
              :enabled="row.enabled"
              :to="to"
              >{{ row.description || $t('services.unbound.blocklists.untitled') }}</RowLink
            >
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
      <!-- Add first, then the actions on the whole list; those only once there is a list. -->
      <template #add>
        <AddButton :to="createPath(servicesPaths.unboundBlocklists)">
          {{ $t('services.unbound.blocklists.add') }}
        </AddButton>
        <template v-if="list.empty === false">
          <v-btn
            color="primary"
            variant="outlined"
            :disabled="apply.applying"
            @click="update"
          >
            <v-spinner
              v-if="updating"
              class="me-2"
            />
            <v-icon
              v-else
              :icon="mdiUpdate"
              start
            />
            {{ $t('services.unbound.blocklists.update') }}
          </v-btn>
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
