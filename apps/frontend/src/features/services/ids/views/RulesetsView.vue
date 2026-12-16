<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { BFormCheckbox, BSpinner } from 'bootstrap-vue-next'
import SearchField from '@/features/app/components/form/SearchField.vue'
import EmptyState from '@/features/app/components/table/EmptyState.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import Notice from '@/features/app/components/Notice.vue'
import { editPath as settingsEditPath, settingsPaths } from '@/features/settings/paths'
import { formatDateTime } from '@/lib/format'
import ServicePage from '../../components/ServicePage.vue'
import { editPath, servicesPaths } from '../../paths'
import IdsGate from '../components/IdsGate.vue'
import RulesetProperties from '../components/RulesetProperties.vue'
import { useIdsRulesetsStore } from '../stores/rulesets'
import { useIdsServiceStore } from '../stores/service'
import { useIdsSettingsStore } from '../stores/settings'

/** The rulesets to download, and downloading them. */
const { list, toggle, toggleAll } = useIdsRulesetsStore()
const rulesets = useIdsRulesetsStore()
const { apply, control, updateRules } = useIdsServiceStore()
const settings = useIdsSettingsStore()
onMounted(() => {
  void list.load()
  if (!settings.form.saved) void settings.form.load()
})

const search = ref('')
const needle = computed(() => search.value.trim().toLowerCase())
const rows = computed(() =>
  list.rows.filter((row) =>
    [row.description, row.id].some((text) => text.toLowerCase().includes(needle.value))
  )
)

/** The cron job that downloads the rules, made by the first apply of the settings. */
const schedule = computed(() =>
  settings.updateCron ? settingsEditPath(settingsPaths.scheduledTasks, settings.updateCron) : null
)

async function download() {
  if (await updateRules.run()) await list.load()
}

const busy = computed(() => toggle.busy || toggleAll.busy || updateRules.busy)
</script>

<template>
  <ServicePage
    page="ids"
    :control="control"
    :error="list.error"
    :retry="list.load"
    :apply="apply"
  >
    <IdsGate />
    <Notice
      v-if="rulesets.anyInstalled === false"
      variant="info"
    >
      {{ $t('services.intrusion_detection.rulesets.first_download') }}
    </Notice>
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('services.intrusion_detection.rulesets.empty') }}</template>
      <template #toolbar>
        <div class="d-flex flex-wrap align-center ga-2 mb-3">
          <v-btn
            variant="tonal"
            :disabled="busy"
            @click="download"
          >
            <BSpinner
              v-if="updateRules.busy"
              small
              class="me-2"
            />
            {{ $t('services.intrusion_detection.rulesets.update') }}
          </v-btn>
          <v-btn
            v-if="schedule"
            variant="outlined"
            :to="schedule"
          >
            {{ $t('services.intrusion_detection.rulesets.schedule') }}
          </v-btn>
          <div class="ms-auto">
            <div class="d-flex flex-wrap ga-2">
              <v-btn
                variant="outlined"
                :disabled="busy || list.rows.every((row) => row.enabled)"
                @click="toggleAll.run(true)"
              >
                {{ $t('services.intrusion_detection.rulesets.enable_all') }}
              </v-btn>
              <v-btn
                variant="outlined"
                :disabled="busy || list.rows.every((row) => !row.enabled)"
                @click="toggleAll.run(false)"
              >
                {{ $t('services.intrusion_detection.rulesets.disable_all') }}
              </v-btn>
            </div>
          </div>
        </div>
        <TableToolbar
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        >
          <SearchField v-model="search" />
        </TableToolbar>
      </template>
      <ActionError :action="toggle" />
      <ActionError :action="toggleAll" />
      <ActionError :action="updateRules" />
      <ListTable
        :caption="$t('services.intrusion_detection.rulesets.caption')"
        :rows="rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(servicesPaths.idsRulesets, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('services.intrusion_detection.rulesets.columns.enabled') }}</th>
          <th scope="col">{{ $t('services.intrusion_detection.rulesets.columns.description') }}</th>
          <th scope="col">{{ $t('services.intrusion_detection.rulesets.columns.updated') }}</th>
        </template>
        <template #row="{ row, to }">
          <td>
            <BFormCheckbox
              :model-value="row.enabled"
              switch
              :disabled="busy"
              :aria-label="
                $t('services.intrusion_detection.rulesets.toggle', { name: row.description })
              "
              @update:model-value="toggle.run(row.id, $event === true, row.description)"
            />
          </td>
          <th scope="row">
            <RowLink :to="to">{{ row.description }}</RowLink>
          </th>
          <td>
            <template v-if="row.updated">{{ formatDateTime(row.updated) }}</template>
            <span
              v-else
              class="text-medium-emphasis"
              >{{ $t('services.intrusion_detection.rulesets.not_installed') }}</span
            >
          </td>
        </template>
        <template #empty>
          <EmptyState :text="$t('services.common.no_matches')" />
        </template>
      </ListTable>
    </TableContainer>
    <RulesetProperties />
  </ServicePage>
</template>
