<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import { BButton, BPlaceholder, BTd, BTh } from 'bootstrap-vue-next'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faCircleCheck } from '@fortawesome/free-solid-svg-icons'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import type { RowStatus } from '@/features/app/components/table/status'
import { msg } from '@shared/i18n/message'
import { useMessage } from '@/lib/useMessage'
import InfoList from '../../components/common/InfoList.vue'
import Notice from '@/features/app/components/Notice.vue'
import FirmwareJobPanel from '../../components/updates/FirmwareJobPanel.vue'
import FirmwareRebootModal from '../../components/updates/FirmwareRebootModal.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { editPath, settingsPaths } from '../../paths'
import {
  releaseDay,
  useFirmwareInfoStore,
  type FirmwareRelease,
} from '../../stores/updates/firmwareInfo'
import { useFirmwareJobStore } from '../../stores/updates/job'
import { useFirmwareOptionsStore } from '../../stores/updates/firmwareOptions'
import { useFirmwareStatusStore, type MirrorState } from '../../stores/updates/firmwareStatus'

const { t } = useTranslation()
const { render } = useMessage()
const info = useFirmwareInfoStore()
const job = useFirmwareJobStore()
const update = useFirmwareStatusStore()
const options = useFirmwareOptionsStore()

/**
 * The one alert of the page: what could not be read, with one Retry for all.
 * None while the firewall reboots, when nothing can be read and the job says why.
 * Retry asks again even when an earlier load worked.
 */
const page = computed(() => ({
  error: job.status === 'rebooting' ? null : (info.error ?? update.error),
  load: () => Promise.all([info.reload(), update.load()]).then(() => undefined),
}))

const installed = computed(() => {
  // null: a placeholder while it loads.
  if (!info.isLoaded) return info.loading ? null : ''
  const { product_name } = info.product
  const name = typeof product_name === 'string' && product_name ? product_name : info.productId
  return [name, info.productVersion].filter(Boolean).join(' ')
})

/** What the last check found. The old result stays until a new one is read. */
const result = computed(() => (update.error ? null : update.status))
/** A job runs, or its result is being read: what is shown may be out of date. */
const stale = computed(() => job.busy || update.loading)

/** The first read of the result is under way: nothing to show of it yet. */
const firstRead = computed(() => update.loading && !update.status)

const infoItems = computed<[label: string, value: string | null][]>(() => [
  [t('settings.updates.status.fields.installed_version.label'), installed.value],
])

const mirrorStatuses: Record<MirrorState, RowStatus> = {
  ok: { severity: 'success', label: msg('settings.updates.status.fields.mirror.states.ok') },
  error: { severity: 'danger', label: msg('settings.updates.status.fields.mirror.states.error') },
  unknown: {
    severity: 'secondary',
    label: msg('settings.updates.status.fields.mirror.states.unknown'),
  },
}

/** The mirror the last check used, and whether it reached it. */
const mirror = computed(() => {
  const url = result.value?.mirror
  if (!url) return null
  const status = mirrorStatuses[stale.value ? 'unknown' : (result.value?.mirrorState ?? 'unknown')]
  return { url, name: options.mirrorName(url), status }
})

/**
 * Why the check failed, in the firewall's words, as nothing else says why.
 * Nothing else of the check is said: updates are a button, none is nothing.
 */
const errorText = computed(() =>
  result.value?.state === 'error' ? render(result.value.message) : ''
)

/** The check that was pressed, to show its button at work while the job runs. */
const pressed = ref(false)
watch(
  () => job.busy,
  (busy) => {
    if (!busy) pressed.value = false
  }
)
/**
 * Back from the reboot of an update: the drawer of what it installed is done
 * with, and a new check reads the installed version and what is left to do.
 */
const router = useRouter()
watch(
  () => job.status,
  (now, before) => {
    if (now !== 'rebooted' || before !== 'rebooting') return
    void router.push(settingsPaths.updatesStatus)
    void check()
  }
)

/**
 * A check of ours that ends shows what it found to install in the drawer. The
 * result is read again when a job ends: the drawer waits for that new result,
 * not the one held before. A check found running when the page opened is not ours.
 */
let heldAtEnd: typeof update.status | undefined
watch(
  () => job.status,
  (now) => {
    if (now === 'done' && job.action === 'check') heldAtEnd = update.status
  }
)
watch(
  () => [update.status, update.loading] as const,
  ([status, loading]) => {
    if (heldAtEnd === undefined || loading || status === heldAtEnd) return
    heldAtEnd = undefined
    if (status?.state === 'updates' || status?.state === 'upgrade') {
      void router.push(settingsPaths.updatesStatusUpdate)
    }
  }
)

async function check() {
  pressed.value = true
  if (!(await job.start('check'))) pressed.value = false
}

/** A check found nothing to install. */
const upToDate = computed(() => result.value?.state === 'current')

/** A check that went well needs no output: only a failed one keeps it. */
const checkWentWell = computed(
  () =>
    job.action === 'check' &&
    job.status === 'done' &&
    !job.error &&
    !update.loading &&
    !!result.value &&
    result.value.state !== 'error'
)
/**
 * The tab shows the output of a check only: an update or upgrade shows its own
 * in the drawer that started it. A job of unknown kind (found running when the
 * page opened) has no drawer, so it shows here.
 */
const hideJob = computed(
  () => checkWentWell.value || job.action === 'update' || job.action === 'upgrade'
)

/** Opens the drawer of what the check found, which installs it. */
const showLabel = computed(() =>
  result.value?.state === 'upgrade'
    ? t('settings.updates.status.actions.upgrade_available')
    : result.value?.state === 'updates'
      ? t('settings.updates.status.actions.update_available')
      : ''
)

/** Where the installed release is in the list, newest first; -1 when it is not. */
const installedAt = computed(() =>
  info.changelog.findIndex((release) => release.version === info.installedRelease)
)
const isInstalled = (release: FirmwareRelease) => release.version === info.installedRelease
const releaseLabel = (release: FirmwareRelease) =>
  isInstalled(release)
    ? t('settings.updates.status.releases.installed', { version: release.version })
    : release.version
/** The installed release is bold, as upstream, and the ones before it faded. */
const releaseClass = (release: FirmwareRelease) => {
  if (isInstalled(release)) return 'fw-bold'
  return installedAt.value >= 0 && info.changelog.indexOf(release) > installedAt.value
    ? 'opacity-50'
    : ''
}

const releaseDate = (release: FirmwareRelease) => {
  const day = releaseDay(release)
  // The firewall prints an ISO date, or 0000-00-00 for one it could not read.
  return day ? t('settings.updates.status.release_date', { date: day }) : release.date
}

onMounted(() => {
  void info.load()
  void update.load()
  void options.load()
})
</script>

<template>
  <SettingsPage
    page="updates"
    :error="page.error"
    :retry="page.load"
  >
    <!-- Stacked below `lg`, side by side from there where there is room. -->
    <div class="d-flex flex-column flex-lg-row flex-lg-wrap align-items-lg-start column-gap-3">
      <SettingsCard
        class="status-column"
        :title="$t('settings.updates.status.sections.status')"
        title-hidden
      >
        <template #info>
          <InfoList
            class="installed"
            :items="infoItems"
          >
            <template v-if="firstRead">
              <dt class="small fw-normal text-body-secondary">
                {{ $t('settings.updates.status.fields.mirror.label') }}
              </dt>
              <dd class="mb-2">
                <BPlaceholder
                  animation="glow"
                  width="60"
                  aria-hidden="true"
                /><span class="visually-hidden">{{ $t('common.loading') }}</span>
              </dd>
            </template>
            <template v-else-if="mirror">
              <dt class="small fw-normal text-body-secondary">
                {{ $t('settings.updates.status.fields.mirror.label') }}
              </dt>
              <dd
                class="mb-2 text-break"
                :class="{ 'opacity-50': stale }"
              >
                <StatusDot :status="mirror.status" />{{ mirror.name || mirror.url }}
                <span
                  v-if="mirror.name"
                  class="d-block small text-body-secondary"
                  >{{ mirror.url }}</span
                >
              </dd>
            </template>
            <template v-if="result?.licensedUntil">
              <dt class="small fw-normal text-body-secondary">
                {{ $t('settings.updates.status.fields.licensed_until.label') }}
              </dt>
              <dd class="mb-2">{{ result.licensedUntil }}</dd>
            </template>
          </InfoList>
          <div class="d-flex flex-wrap align-items-center column-gap-3 row-gap-2 mb-3">
            <BButton
              variant="outline-secondary"
              size="sm"
              :loading="pressed && job.busy"
              :loading-text="$t('settings.updates.status.checking')"
              :disabled="job.busy"
              @click="check"
            >
              {{ $t('settings.updates.status.check') }}
            </BButton>
            <p
              v-if="upToDate"
              class="mb-0"
              :class="{ 'opacity-50': stale }"
            >
              <FontAwesomeIcon
                :icon="faCircleCheck"
                class="text-success me-2"
                aria-hidden="true"
              />{{ $t('settings.updates.status.up_to_date') }}
            </p>
          </div>
          <div
            role="status"
            :class="{ 'opacity-50': stale }"
          >
            <BButton
              v-if="showLabel"
              variant="primary"
              size="sm"
              :to="settingsPaths.updatesStatusUpdate"
            >
              {{ showLabel }}
            </BButton>
            <Notice
              v-else-if="errorText"
              variant="danger"
            >
              {{ errorText }}
            </Notice>
          </div>
        </template>
      </SettingsCard>
      <!-- Always there: it follows the job that runs, and the check beside it waits for it. -->
      <FirmwareRebootModal />
      <FirmwareJobPanel
        compact
        :dismissed="hideJob"
        class="job-column"
      />
    </div>
    <h2 class="fs-6 fw-semibold mt-2 mb-2">{{ $t('settings.updates.status.releases.title') }}</h2>
    <ListTable
      :caption="$t('settings.updates.status.releases.caption')"
      header-hidden
      :rows="info.changelog"
      :row-key="({ version }) => version"
      :to="({ version }) => editPath(settingsPaths.updatesStatus, version)"
      :row-class="releaseClass"
      :loading="info.loading"
      :empty-text="info.isLoaded ? $t('settings.updates.status.releases.empty') : undefined"
    >
      <template #header>
        <BTh scope="col">{{ $t('settings.updates.status.releases.columns.release') }}</BTh>
        <BTh scope="col">{{ $t('settings.updates.status.releases.columns.date') }}</BTh>
      </template>
      <template #row="{ row, to }">
        <BTh
          scope="row"
          :class="{ 'fw-normal': !isInstalled(row) }"
        >
          <RowLink :to="to">{{ releaseLabel(row) }}</RowLink>
        </BTh>
        <BTd>{{ releaseDate(row) }}</BTd>
      </template>
    </ListTable>
  </SettingsPage>
</template>

<style scoped>
/* The check belongs to the version above it: no more space than between two items. */
.installed {
  margin-bottom: 0.5rem !important;
}
.job-column {
  max-width: 40rem;
  min-width: 0;
}
/* Flex bases are widths only in a row. */
@media (min-width: 992px) {
  .status-column {
    flex: 0 1 40rem;
  }
  .job-column {
    align-self: stretch;
    flex: 1 1 30rem;
    max-width: none;
  }
}
</style>
