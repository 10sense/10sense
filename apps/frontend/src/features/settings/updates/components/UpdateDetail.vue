<script setup lang="ts">
import { computed, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import RouteDrawer from '@/features/app/components/RouteDrawer.vue'
import { formatBytes } from '@/lib/format'
import { settingsPaths } from '../../paths'
import { releaseOf, useFirmwareInfoStore } from '../stores/firmwareInfo'
import { useFirmwareJobStore } from '../stores/job'
import { useFirmwareStatusStore } from '../stores/firmwareStatus'
import type { ChangeKind } from '../updateStatus'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import FirmwareJobPanel from './FirmwareJobPanel.vue'
import LoadErrorNotice from '@/features/app/components/LoadErrorNotice.vue'
import Notice from '@/features/app/components/Notice.vue'
import ContentPlaceholder from './ContentPlaceholder.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import PackageChangeTable from './PackageChangeTable.vue'
import ReleaseNotes from './ReleaseNotes.vue'
import UpToDate from './UpToDate.vue'

/**
 * What the last check found to install, and the button that installs it. The
 * status is read by the Status tab under the drawer. The firewall's
 * `status_msg` is not shown: it is in the firewall's language, so the summary is
 * worked out from the packages.
 */
const { t } = useTranslation()
const job = useFirmwareJobStore()
const update = useFirmwareStatusStore()
const info = useFirmwareInfoStore()

/**
 * What the last check found. It stays when a read of it fails, as while an
 * update restarts the firewall's web server: the page says so.
 * Only without one is the failure shown here.
 */
const result = computed(() => update.status)
const isUpgrade = computed(() => result.value?.state === 'upgrade')
const hasOffer = computed(() => result.value?.state === 'updates' || isUpgrade.value)

/** An update started here ended well: the drawer says so under its output, not that nothing was found. */
const finished = computed(() => job.action === 'update' && job.status === 'done' && !job.error)
/** The version the update started here installs, as the check named it. */
const installing = ref('')
/**
 * Nothing is left to install. The firewall deletes the check result when an
 * update starts (upstream's `firmware flush`), so the status no longer says
 * so; the installed version does, read again when the job ends: it is the one
 * the check offered. A status of a later check says it too.
 */
const upToDate = computed(
  () =>
    result.value?.state === 'current' ||
    (!!installing.value && !info.loading && info.productVersion === installing.value)
)

const state = computed(() => {
  if (hasOffer.value || finished.value) return undefined
  // A failed first read has a notice of its own.
  if (!update.status) return update.error ? undefined : 'loading'
  return 'empty'
})

const title = computed(() =>
  isUpgrade.value
    ? t('settings.updates.status.detail.title_upgrade')
    : t('settings.updates.status.detail.title_update')
)

const summary = computed(() => {
  const version = result.value?.version
  if (isUpgrade.value) {
    return version
      ? t('settings.updates.status.detail.summary.upgrade_to', { version })
      : t('settings.updates.status.detail.summary.upgrade')
  }
  return version
    ? t('settings.updates.status.detail.summary.update_to', { version })
    : t('settings.updates.status.detail.summary.update')
})

const changes = computed(() => result.value?.changes ?? [])
const ofKind = (kind: ChangeKind) => changes.value.filter((c) => c.kind === kind)

const counts = computed(() =>
  t('settings.updates.status.detail.counts', {
    updated: ofKind('upgrade').length,
    added: ofKind('new').length,
    removed: ofKind('remove').length,
    reinstalled: ofKind('reinstall').length,
    downgraded: ofKind('downgrade').length,
  })
)

const download = computed(() => {
  const bytes = result.value?.downloadSize ?? 0
  return bytes > 0
    ? t('settings.updates.status.detail.download_size', { size: formatBytes(bytes) })
    : ''
})

/** One table per kind of change, in the order that matters most to read. */
const groups = computed(() => {
  const captions: [ChangeKind, string][] = [
    ['upgrade', t('settings.updates.status.detail.changes.captions.upgrade')],
    ['new', t('settings.updates.status.detail.changes.captions.new')],
    ['remove', t('settings.updates.status.detail.changes.captions.remove')],
    ['downgrade', t('settings.updates.status.detail.changes.captions.downgrade')],
    ['reinstall', t('settings.updates.status.detail.changes.captions.reinstall')],
  ]
  return captions
    .map(([kind, caption]) => ({ kind, caption, rows: ofKind(kind) }))
    .filter(({ rows }) => rows.length > 0)
})

/** The install button. Its labels and warnings are upstream's. */
const offer = computed(() => {
  const version = result.value?.version
  if (isUpgrade.value) {
    return {
      action: 'upgrade' as const,
      label: version
        ? t('settings.updates.status.actions.upgrade_to', { version })
        : t('settings.updates.status.actions.upgrade'),
      warning: t('settings.updates.status.confirm.upgrade'),
    }
  }
  return {
    action: 'update' as const,
    label: version
      ? t('settings.updates.status.actions.update_to', { version })
      : t('settings.updates.status.actions.update'),
    // As upstream: an update asks only if it reboots.
    warning: result.value?.reboot ? t('settings.updates.status.confirm.update') : undefined,
  }
})

/** The release the notes are of: the one installed, or the one it patches. */
const notesOf = computed(() =>
  releaseOf(
    result.value?.version ?? '',
    info.changelog.map((release) => release.version)
  )
)

// The drawer stays: the job's output shows under the button that started it.
async function install() {
  installing.value = offer.value.action === 'update' ? (result.value?.version ?? '') : ''
  await job.start(offer.value.action)
}
</script>

<template>
  <RouteDrawer
    :title="title"
    :close-to="settingsPaths.updatesStatus"
  >
    <StateNotice
      v-if="state === 'empty'"
      state="empty"
      :message="$t('settings.updates.status.detail.empty')"
    />
    <!-- The summary, its counts and the section headings, as they will come. -->
    <ContentPlaceholder
      v-else-if="state === 'loading'"
      :lines="[70, 100, 60, 45, 40, 45]"
    />
    <LoadErrorNotice
      v-else-if="!update.status && !finished"
      :error="update.error"
    />

    <div v-if="hasOffer && result">
      <p class="mb-1 font-weight-semibold">{{ summary }}</p>
      <!-- Two sentences side by side, the second only when the size is known. -->
      <p>
        {{ counts }}
        <template v-if="download">{{ download }}</template>
      </p>

      <template v-if="result.instructions">
        <h3 class="text-body-large font-weight-semibold">
          {{ $t('settings.updates.status.instructions') }}
        </h3>
        <p class="text-pre-line">{{ result.instructions }}</p>
      </template>

      <ReleaseNotes
        v-if="notesOf"
        :version="notesOf"
      />

      <PackageChangeTable
        v-for="group in groups"
        :key="group.kind"
        :caption="group.caption"
        :changes="group.rows"
      />

      <!-- Said with an icon and words, never by colour alone (see `Notice`). -->
      <Notice
        v-if="result.reboot"
        variant="warning"
      >
        {{ $t('settings.updates.status.detail.reboot') }}
      </Notice>

      <ConfirmingButton
        :color="offer.action === 'upgrade' ? 'warning' : 'primary'"
        variant="flat"
        :title="offer.warning ? $t('settings.updates.status.confirm.title') : undefined"
        :message="offer.warning"
        :disabled="job.busy || update.loading"
        @confirm="install"
      >
        {{ offer.label }}
      </ConfirmingButton>
    </div>

    <!-- Always there, as on the tab; a check is the tab's to show. -->
    <FirmwareJobPanel
      compact
      :dismissed="job.action === 'check'"
      class="mt-3"
    />
    <template v-if="finished">
      <p class="mb-2">{{ $t('settings.updates.status.detail.finished') }}</p>
      <UpToDate v-if="upToDate" />
    </template>

    <template #footer="{ close }">
      <DrawerFooter @close="close" />
    </template>
  </RouteDrawer>
</template>
