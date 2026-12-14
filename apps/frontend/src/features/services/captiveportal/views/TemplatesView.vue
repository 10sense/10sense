<script setup lang="ts">
import { onMounted } from 'vue'
import { BButton, BTd, BTh } from 'bootstrap-vue-next'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faDownload } from '@fortawesome/free-solid-svg-icons'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import ActionError from '@/features/settings/components/common/ActionError.vue'
import { formatList } from '@/lib/format'
import ServicePage from '../../components/ServicePage.vue'
import { createPath, editPath, servicesPaths } from '../../paths'
import { useCaptivePortalServiceStore } from '../stores/service'
import { useCaptivePortalTemplatesStore } from '../stores/templates'
import { useCaptivePortalZonesStore } from '../stores/zones'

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
          <BTh scope="col">{{ $t('services.captive_portal.templates.columns.name') }}</BTh>
          <BTh scope="col">{{ $t('services.captive_portal.templates.columns.used_by') }}</BTh>
          <BTh scope="col">
            <span class="visually-hidden">{{
              $t('services.captive_portal.templates.columns.actions')
            }}</span>
          </BTh>
        </template>
        <template #row="{ row, to }">
          <BTh scope="row">
            <RowLink :to="to">{{ row.name }}</RowLink>
          </BTh>
          <BTd>
            <template v-if="usedBy(row.id).length">{{ formatList(usedBy(row.id)) }}</template>
            <span
              v-else
              class="text-body-tertiary"
              >–</span
            >
          </BTd>
          <BTd class="text-end">
            <BButton
              variant="outline-secondary"
              size="sm"
              :title="$t('services.captive_portal.templates.download_named', { name: row.name })"
              :aria-label="
                $t('services.captive_portal.templates.download_named', { name: row.name })
              "
              :disabled="store.download.busy"
              @click="store.download.run(row.fileid)"
            >
              <FontAwesomeIcon
                :icon="faDownload"
                aria-hidden="true"
              />
            </BButton>
          </BTd>
        </template>
      </ListTable>
      <ActionError :action="store.download" />
      <template #add>
        <AddButton :to="createPath(servicesPaths.captivePortalTemplates)">
          {{ $t('services.captive_portal.templates.add') }}
        </AddButton>
        <ConfirmingButton
          variant="outline-secondary"
          :loading="store.download.busy"
          @confirm="store.download.run()"
        >
          <FontAwesomeIcon
            :icon="faDownload"
            class="me-2"
            aria-hidden="true"
          />
          {{ $t('services.captive_portal.templates.download_default') }}
        </ConfirmingButton>
      </template>
    </TableContainer>
  </ServicePage>
</template>
