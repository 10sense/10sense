<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import { useCurrentId } from '@/features/app/composables/useCurrentId'
import { BTd, BTh, BButton } from 'bootstrap-vue-next'
import SearchField from '@/features/app/components/form/SearchField.vue'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faCircleCheck } from '@fortawesome/free-solid-svg-icons'
import FilterBar from '@/features/app/components/filter/FilterBar.vue'
import FilterField from '@/features/app/components/filter/FilterField.vue'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import ClearFilters from '@/features/app/components/panel/ClearFilters.vue'
import type { Option } from '@shared/zod/common.dto'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import Notice from '@/features/app/components/Notice.vue'
import FirmwareJobPanel from '../../components/updates/FirmwareJobPanel.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { editPath, settingsPaths } from '../../paths'
import { useFirmwareInfoStore, type FirmwarePlugin } from '../../stores/updates/firmwareInfo'
import { useFirmwareJobStore } from '../../stores/updates/job'
import { usePluginFilterStore, type InstalledChoice } from '../../stores/updates/pluginFilter'
import { isOffered, pluginState } from '../../stores/updates/pluginState'

const { t } = useTranslation()
const info = useFirmwareInfoStore()
const job = useFirmwareJobStore()
const filter = usePluginFilterStore()

// Retry asks again even when an earlier load worked.
const page = computed(() => ({ error: info.error, load: () => info.reload() }))

// A select's value is its key: a tier can be empty, and "all" is no tier.
const ALL = 'all'
const TIER_PREFIX = 'tier:'
const tierKey = computed({
  get: () => (filter.tier === null ? ALL : `${TIER_PREFIX}${filter.tier}`),
  set: (key: string) => (filter.tier = key === ALL ? null : key.slice(TIER_PREFIX.length)),
})

const tierOptions = computed<Option[]>(() => [
  {
    value: ALL,
    label: t('settings.updates.plugins.filter.tier.options.all', { count: filter.allTiersCount }),
  },
  ...filter.tiers.map((tier) => {
    const count = filter.tierCounts.get(tier) ?? 0
    return {
      value: `${TIER_PREFIX}${tier}`,
      label:
        tier === ''
          ? t('settings.updates.plugins.filter.tier.options.none', { count })
          : t('settings.updates.plugins.filter.tier.options.tier', { tier, count }),
    }
  }),
])

const installedOptions = computed<Option[]>(() => [
  {
    value: 'all',
    label: t('settings.updates.plugins.filter.installed.options.all', {
      count: filter.installedCounts.all,
    }),
  },
  {
    value: 'installed',
    label: t('settings.updates.plugins.filter.installed.options.installed', {
      count: filter.installedCounts.installed,
    }),
  },
  {
    value: 'not_installed',
    label: t('settings.updates.plugins.filter.installed.options.not_installed', {
      count: filter.installedCounts.not_installed,
    }),
  },
])

const detailPath = ({ name }: FirmwarePlugin) => editPath(settingsPaths.updatesPlugins, name)

/**
 * "Missing" and "misconfigured" are what upstream calls conflicts. Reading them
 * needs the list; the legacy page offers the resolver only for missing plugins
 * (it installs them), and the reset for either.
 */
const offered = computed(() => isOffered(info.plugins))
const states = computed(() => info.plugins.map((row) => pluginState(row, offered.value)))
const hasMissing = computed(() => states.value.includes('missing'))
const hasConflict = computed(() => hasMissing.value || states.value.includes('misconfigured'))

/**
 * Upstream's test for "no update check yet": no plugin that a repository offers
 * (`provided`). The list then has only what is installed or configured, and the
 * firewall has no catalogue to offer more from.
 */
const needsCheck = computed(() => info.isLoaded && !offered.value)

const emptyText = computed(() => {
  if (!info.isLoaded) return undefined
  return filter.isActive && info.plugins.length > 0
    ? t('settings.updates.plugins.empty_filtered')
    : t('settings.updates.plugins.empty')
})

onMounted(() => void info.load())

// Jobs and the list refresh that follows one block every action.
const blocked = computed(() => job.busy || info.loading)

type Action = 'resolve' | 'reset' | 'check'
/** The action that was pressed, to show its button at work while the job runs. */
const pressed = ref<Action | null>(null)
watch(
  () => job.busy,
  (busy) => {
    if (!busy) pressed.value = null
  }
)

async function run(action: Action) {
  pressed.value = action
  const started = await (action === 'resolve'
    ? job.start('sync_plugins')
    : action === 'reset'
      ? job.start('resync_plugins')
      : job.start('check'))
  if (!started) pressed.value = null
}

// A notice, or the resolver in it, that goes (the conflict is resolved) takes the
// pressed button, and the keyboard focus, with it: the list gets it.
const results = useTemplateRef('results')
// With a drawer open the focus is its own (it keeps it when its button changes).
const drawerId = useCurrentId()
watch([hasConflict, hasMissing, needsCheck], async (now, before) => {
  if (drawerId.value !== null || !now.some((shown, i) => !shown && before[i])) return
  await nextTick()
  if (!document.activeElement || document.activeElement === document.body) {
    results.value?.focus()
  }
})
</script>

<template>
  <SettingsPage
    page="updates"
    :error="page.error"
    :retry="page.load"
  >
    <!-- Always there: it follows the job that runs, and the actions wait for it. -->
    <FirmwareJobPanel />
    <Notice
      v-if="hasConflict"
      variant="warning"
    >
      {{ $t('settings.updates.plugins.conflicts.message') }}
      <template #actions>
        <ConfirmingButton
          v-if="hasMissing"
          variant="secondary"
          size="sm"
          :title="$t('settings.updates.plugins.conflicts.resolve_confirm.title')"
          :message="$t('settings.updates.plugins.conflicts.resolve_confirm.message')"
          :confirm-label="$t('settings.updates.plugins.conflicts.resolve_confirm.proceed')"
          :loading="job.busy && pressed === 'resolve'"
          :disabled="blocked"
          @confirm="run('resolve')"
        >
          {{ $t('settings.updates.plugins.conflicts.resolve') }}
        </ConfirmingButton>
        <ConfirmingButton
          variant="secondary"
          size="sm"
          :title="$t('settings.updates.plugins.conflicts.reset_confirm.title')"
          :message="$t('settings.updates.plugins.conflicts.reset_confirm.message')"
          :confirm-label="$t('settings.updates.plugins.conflicts.reset_confirm.proceed')"
          :loading="job.busy && pressed === 'reset'"
          :disabled="blocked"
          @confirm="run('reset')"
        >
          {{ $t('settings.updates.plugins.conflicts.reset') }}
        </ConfirmingButton>
      </template>
    </Notice>
    <Notice
      v-if="needsCheck"
      variant="secondary"
    >
      {{ $t('settings.updates.plugins.no_check.message') }}
      <template #actions>
        <BButton
          variant="secondary"
          size="sm"
          :loading="job.busy && pressed === 'check'"
          :loading-text="$t('common.loading')"
          :disabled="blocked"
          @click="run('check')"
        >
          {{ $t('settings.updates.plugins.no_check.action') }}
        </BButton>
      </template>
    </Notice>
    <Notice
      v-if="(hasConflict || needsCheck) && blocked"
      variant="info"
    >
      {{
        job.busy
          ? $t('settings.updates.plugins.actions.blocked')
          : $t('settings.updates.plugins.actions.reloading')
      }}
    </Notice>
    <FilterBar>
      <SearchField v-model="filter.text" />
      <FilterField
        id="plugin-tier"
        :label="$t('settings.updates.plugins.filter.tier.title')"
      >
        <OptionSelect
          id="plugin-tier"
          v-model="tierKey"
          :options="tierOptions"
          small
        />
      </FilterField>
      <FilterField
        id="plugin-installed"
        :label="$t('settings.updates.plugins.filter.installed.title')"
      >
        <OptionSelect
          id="plugin-installed"
          :model-value="filter.installed"
          :options="installedOptions"
          small
          @update:model-value="filter.installed = $event as InstalledChoice"
        />
      </FilterField>
      <ClearFilters
        :disabled="!filter.isActive"
        @clear="filter.clear()"
      />
    </FilterBar>
    <div
      ref="results"
      tabindex="-1"
      class="results"
    >
      <ListTable
        :caption="$t('settings.updates.plugins.caption')"
        :rows="filter.filtered"
        :row-key="({ name }) => name"
        :to="detailPath"
        :loading="info.loading"
        :empty-text="emptyText"
      >
        <template #header>
          <!-- The columns speak for themselves: their names are for screen readers. -->
          <BTh
            scope="col"
            class="visually-hidden"
            >{{ $t('settings.updates.plugins.columns.name') }}</BTh
          >
          <BTh
            scope="col"
            class="visually-hidden"
            >{{ $t('settings.updates.plugins.columns.description') }}</BTh
          >
          <BTh
            scope="col"
            class="visually-hidden"
            >{{ $t('settings.updates.plugins.columns.version') }}</BTh
          >
        </template>
        <template #row="{ row, to }">
          <!-- Installed plugins: bold, after a check mark that says so. -->
          <BTh
            scope="row"
            :class="{ 'fw-normal': !row.installed }"
          >
            <span
              class="installed-mark me-2"
              :role="row.installed ? 'img' : undefined"
              :aria-label="
                row.installed ? $t('settings.updates.plugins.states.installed') : undefined
              "
            >
              <FontAwesomeIcon
                v-if="row.installed"
                :icon="faCircleCheck"
                class="text-success"
                aria-hidden="true"
              />
            </span>
            <RowLink :to="to">{{ row.name }}</RowLink>
          </BTh>
          <BTd class="text-body-secondary">{{ row.comment }}</BTd>
          <BTd>{{ row.version }}</BTd>
        </template>
      </ListTable>
    </div>
  </SettingsPage>
</template>

<style scoped>
/* Keeps the names in line whether or not a mark is in front of them. */
.installed-mark {
  display: inline-block;
  width: 1em;
}

/* Only a place for the focus to go to; it is not a control. */
.results:focus {
  outline: none;
}
</style>
