<script setup lang="ts">
import { onMounted } from 'vue'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import { formatList } from '@/lib/format'
import ServicePage from '../../components/ServicePage.vue'
import { createPath, editPath, servicesPaths } from '../../paths'
import { useCaptivePortalServiceStore } from '../stores/service'
import { useCaptivePortalTemplatesStore } from '../stores/templates'
import { useCaptivePortalZonesStore } from '../stores/zones'
import { mdiDownload } from '@mdi/js'

/** Login page templates, and the default one to start a new one from. */
const store = useCaptivePortalTemplatesStore()
const zones = useCaptivePortalZonesStore()
const { apply, control } = useCaptivePortalServiceStore()
onMounted(() => {
  void store.list.load()
  if (zones.list.empty === null && !zones.list.loading) void zones.list.load()
})

const usedBy = (id: string) => store.usedBy.get(id) ?? []
</script>

<template>
  <ServicePage
    page="captivePortal"
    :control="control"
    :error="store.list.error"
    :retry="store.list.load"
    :apply="apply"
  >
    <TableContainer :empty="store.list.empty">
      <template #empty>{{ $t('services.captive_portal.templates.empty') }}</template>
      <ListTable
        :caption="$t('services.captive_portal.templates.caption')"
        :rows="store.list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(servicesPaths.captivePortalTemplates, row.id)"
        :loading="store.list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('services.captive_portal.templates.columns.name') }}</th>
          <th scope="col">{{ $t('services.captive_portal.templates.columns.used_by') }}</th>
          <th scope="col">
            <span class="d-sr-only">{{
              $t('services.captive_portal.templates.columns.actions')
            }}</span>
          </th>
        </template>
        <template #row="{ row, to }">
          <th scope="row">
            <RowLink :to="to">{{ row.name }}</RowLink>
          </th>
          <td>
            <template v-if="usedBy(row.id).length">{{ formatList(usedBy(row.id)) }}</template>
            <span
              v-else
              class="text-disabled"
              >–</span
            >
          </td>
          <td class="text-end">
            <v-btn
              variant="outlined"
              size="small"
              :title="$t('services.captive_portal.templates.download_named', { name: row.name })"
              :aria-label="
                $t('services.captive_portal.templates.download_named', { name: row.name })
              "
              :disabled="store.download.busy"
              @click="store.download.run(row.fileid)"
            >
              <v-icon
                :icon="mdiDownload"
                aria-hidden="true"
              />
            </v-btn>
          </td>
        </template>
      </ListTable>
      <ActionError :action="store.download" />
      <template #add>
        <AddButton :to="createPath(servicesPaths.captivePortalTemplates)">
          {{ $t('services.captive_portal.templates.add') }}
        </AddButton>
        <ConfirmingButton
          variant="outlined"
          :loading="store.download.busy"
          @confirm="store.download.run()"
        >
          <v-icon
            :icon="mdiDownload"
            class="me-2"
            aria-hidden="true"
          />
          {{ $t('services.captive_portal.templates.download_default') }}
        </ConfirmingButton>
      </template>
    </TableContainer>
  </ServicePage>
</template>
