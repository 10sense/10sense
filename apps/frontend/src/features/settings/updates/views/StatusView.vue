<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import type { RowStatus } from '@/features/app/components/table/status'
import { msg } from '@shared/i18n/message'
import { useMessage } from '@/lib/useMessage'
import InfoList from '../../components/InfoList.vue'
import Notice from '@/features/app/components/Notice.vue'
import FirmwareJobPanel from '../components/FirmwareJobPanel.vue'
import FirmwareRebootModal from '../components/FirmwareRebootModal.vue'
import UpToDate from '../components/UpToDate.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import LoadErrorNotice from '@/features/app/components/LoadErrorNotice.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { editPath, settingsPaths } from '../../paths'
import { releaseDay, useFirmwareInfoStore, type FirmwareRelease } from '../stores/firmwareInfo'
import { useFirmwareJobStore } from '../stores/job'
import { useUpdateCheck } from '../composables/useUpdateCheck'
import { useFirmwareOptionsStore } from '../stores/firmwareOptions'
import { useFirmwareStatusStore } from '../stores/firmwareStatus'
import type { MirrorState } from '../updateStatus'

const { t } = useTranslation()
const { render } = useMessage()
const info = useFirmwareInfoStore()
const job = useFirmwareJobStore()
const update = useFirmwareStatusStore()
const options = useFirmwareOptionsStore()

/**
 * What could not be read. Nothing while the firewall reboots, when nothing can be
 * read and the job says why.
 */
const infoError = computed(() => (job.status === 'rebooting' ? null : info.error))
const updateError = computed(() => (job.status === 'rebooting' ? null : update.error))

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
const { check, checking } = useUpdateCheck()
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

/**
 * The check found something to install: Details opens the drawer that installs
 * it, and another check is not offered until then.
 */
const hasOffer = computed(
  () => result.value?.state === 'updates' || result.value?.state === 'upgrade'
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
  if (isInstalled(release)) return 'font-weight-bold'
  return installedAt.value >= 0 && info.changelog.indexOf(release) > installedAt.value
    ? 'text-medium-emphasis'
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
  <TabPage>
    <!-- Stacked below `lg`; side by side from there where there is room. -->
    <v-form-column class="d-flex flex-column flex-lg-row flex-lg-wrap align-lg-start gc-3">
      <!-- A form's width, shrinking in the row when the panel needs the room. -->
      <v-form-column class="default-form-width">
        <SectionCard
          :title="$t('settings.updates.status.sections.status')"
          title-hidden
        >
          <template #info>
            <InfoList
              class="installed"
              :items="infoItems"
            >
              <template v-if="firstRead">
                <dt class="text-body-small font-weight-regular text-medium-emphasis">
                  {{ $t('settings.updates.status.fields.mirror.label') }}
                </dt>
                <dd class="mb-2">
                  <v-skeleton-loader
                    width="60"
                    aria-hidden="true"
                    type="text"
                  /><span class="d-sr-only">{{ $t('common.loading') }}</span>
                </dd>
              </template>
              <template v-else-if="mirror">
                <dt class="text-body-small font-weight-regular text-medium-emphasis">
                  {{ $t('settings.updates.status.fields.mirror.label') }}
                </dt>
                <dd
                  class="mb-2 text-break"
                  :class="{ 'opacity-50': stale }"
                >
                  <StatusDot :status="mirror.status" />{{ mirror.name || mirror.url }}
                  <span
                    v-if="mirror.name"
                    class="d-block text-body-small text-medium-emphasis"
                    >{{ mirror.url }}</span
                  >
                </dd>
              </template>
              <template v-if="result?.licensedUntil">
                <dt class="text-body-small font-weight-regular text-medium-emphasis">
                  {{ $t('settings.updates.status.fields.licensed_until.label') }}
                </dt>
                <dd class="mb-2">{{ result.licensedUntil }}</dd>
              </template>
            </InfoList>
            <LoadErrorNotice
              v-if="updateError"
              :error="updateError"
            />
            <div
              role="status"
              :class="{ 'opacity-50': stale }"
            >
              <Notice
                v-if="errorText"
                variant="danger"
              >
                {{ errorText }}
              </Notice>
            </div>
            <div class="d-flex flex-wrap align-center gc-3 gr-2 mb-3">
              <v-btn
                variant="outlined"
                size="small"
                :loading="checking"
                :disabled="job.busy || hasOffer"
                @click="check"
              >
                {{ $t('settings.updates.status.check') }}
              </v-btn>
              <v-btn
                v-if="hasOffer"
                color="primary"
                variant="flat"
                size="small"
                :class="{ 'opacity-50': stale }"
                :to="settingsPaths.updatesStatusUpdate"
              >
                {{ $t('common.details') }}
              </v-btn>
              <UpToDate
                v-if="upToDate"
                :class="{ 'opacity-50': stale }"
              />
            </div>
          </template>
        </SectionCard>
      </v-form-column>
      <!-- Always there: it follows the job that runs, and the check beside it waits for it. -->
      <FirmwareRebootModal />
      <FirmwareJobPanel
        compact
        :dismissed="hideJob"
        class="job-column align-self-lg-stretch"
      />
    </v-form-column>
    <h2 class="text-body-large font-weight-semibold mt-2 mb-2">
      {{ $t('settings.updates.status.releases.title') }}
    </h2>
    <TableContainer
      :empty="info.isLoaded ? info.changelog.length === 0 : null"
      :error="infoError"
    >
      <template #empty>{{ $t('settings.updates.status.releases.empty') }}</template>
      <ListTable
        :caption="$t('settings.updates.status.releases.caption')"
        header-hidden
        :rows="info.changelog"
        :row-key="({ version }) => version"
        :to="({ version }) => editPath(settingsPaths.updatesStatus, version)"
        :row-class="releaseClass"
        :loading="info.loading"
      >
        <template #header>
          <th scope="col">{{ $t('settings.updates.status.releases.columns.release') }}</th>
          <th scope="col">{{ $t('settings.updates.status.releases.columns.date') }}</th>
        </template>
        <template #row="{ row, to }">
          <th
            scope="row"
            :class="{ 'font-weight-regular': !isInstalled(row) }"
          >
            <RowLink :to="to">{{ releaseLabel(row) }}</RowLink>
          </th>
          <td>{{ releaseDate(row) }}</td>
        </template>
      </ListTable>
    </TableContainer>
  </TabPage>
</template>

<style scoped>
/* CSS kept: InfoList has its own margin below. The check belongs to the
   version above it: no more space than between two items. */
.installed {
  margin-bottom: 0.5rem !important;
}
/* CSS kept: no utility sets min-width, or a flex basis other than auto, 0 or 100%. */
.job-column {
  min-width: 0;
}
/* Vuetify's `lg`, where the row starts: a flex basis is a width only in a row. */
@media (min-width: 1145px) {
  .job-column {
    flex: 1 1 30rem;
  }
}
</style>
