<script setup lang="ts">
import { computed, mergeProps, ref, useId, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import { mdiCloudCheckOutline, mdiCloudQuestionOutline, mdiNewBox, mdiUpdate } from '@mdi/js'
import { settingsPaths } from '@/features/settings/paths'
import UpToDate from '@/features/settings/updates/components/UpToDate.vue'
import { useUpdateCheck } from '@/features/settings/updates/composables/useUpdateCheck'
import { useFirmwareJobStore } from '@/features/settings/updates/stores/job'
import { useMessage } from '@/lib/useMessage'
import { useUpdateAvailabilityStore } from '../../stores/updateAvailabilityStore'

/**
 * The firewall's update status (useUpdateAvailability polls it), always in the
 * top bar. Its icon tells the status apart by shape, not by colour alone:
 * something to install now (a major release or updates) has a badge; a newer
 * release that the last check does not know yet has none; up to date has a
 * check; no check result, a failed check or no status read yet are the least
 * prominent. A click opens a menu that says the same and offers what to do:
 * install, open Firmware, or check for updates in place.
 */
const store = useUpdateAvailabilityStore()
const job = useFirmwareJobStore()
const { t } = useTranslation()
const { render } = useMessage()
const titleId = `${useId()}-title`

const availability = computed(() => store.availability)
const kind = computed(() => availability.value.kind)
const install = computed(() => kind.value === 'upgrade' || kind.value === 'updates')
/** Only a check tells more: the menu offers one. */
const checkable = computed(() => ['unchecked', 'error', 'none'].includes(kind.value))

const icon = computed(() => {
  if (install.value) return mdiUpdate
  if (kind.value === 'release') return mdiNewBox
  if (kind.value === 'current') return mdiCloudCheckOutline
  return mdiCloudQuestionOutline
})

const label = computed(() => {
  const { version } = availability.value
  switch (kind.value) {
    case 'upgrade':
      return version
        ? t('app.update_notification.upgrade_version', { version })
        : t('app.update_notification.upgrade')
    case 'updates':
      return version
        ? t('app.update_notification.updates_version', { version })
        : t('app.update_notification.updates')
    case 'release':
      return t('app.update_notification.release', { version })
    case 'current':
      return t('app.update_notification.current')
    case 'unchecked':
      return t('app.update_notification.unchecked')
    case 'error':
      return t('app.update_notification.error')
    default:
      return t('app.update_notification.unknown')
  }
})

/** Without a status, the menu says what the tooltip of `unchecked` says: there is none to tell. */
const menuText = computed(() =>
  kind.value === 'none' ? t('app.update_notification.unchecked') : label.value
)
const errorText = computed(() =>
  availability.value.message ? render(availability.value.message) : ''
)

const open = ref(false)
const { check, checking } = useUpdateCheck()
/** A job runs that this menu did not start: Firmware shows it. */
const busyElsewhere = computed(() => job.busy && !checking.value)
const busyLabel = computed(() =>
  job.title ? render(job.title) : t('app.update_notification.busy')
)

/**
 * Only a follower has the job store poll the job: the open menu follows it, to
 * know whether one runs, and so does a check of its own until it ends, so that
 * the status is read again then (useUpdateAvailability) also with the menu closed.
 */
watch(
  () => open.value || checking.value,
  (following, _, onCleanup) => {
    if (following) onCleanup(job.follow())
  },
  { immediate: true }
)
</script>

<template>
  <v-menu
    v-model="open"
    location="bottom end"
    :close-on-content-click="false"
  >
    <template #activator="{ props: menu }">
      <v-tooltip
        :text="label"
        location="bottom"
      >
        <template #activator="{ props: tooltip }">
          <!-- Around the button, not its icon: the button's overflow would clip the dot.
               The dot is Vuetify's polite status: it says what the button says. -->
          <v-badge
            :model-value="install"
            color="warning"
            dot
            :label="label"
          >
            <v-btn
              v-bind="mergeProps(menu, tooltip, { 'aria-haspopup': 'dialog' })"
              variant="text"
              size="small"
              icon
              :aria-label="label"
            >
              <v-icon
                :icon="icon"
                :class="{ 'text-medium-emphasis': checkable }"
              />
            </v-btn>
          </v-badge>
        </template>
      </v-tooltip>
    </template>

    <v-card
      role="dialog"
      :aria-labelledby="titleId"
      width="20rem"
    >
      <v-card-title
        :id="titleId"
        tag="h2"
        class="text-title-small mb-0"
      >
        {{ $t('app.update_notification.title') }}
      </v-card-title>
      <v-card-text>
        <UpToDate v-if="kind === 'current'" />
        <template v-else>
          <p class="mb-3">{{ menuText }}</p>
          <p
            v-if="errorText"
            class="text-body-small text-medium-emphasis mb-3"
          >
            {{ errorText }}
          </p>
          <div class="d-flex flex-wrap ga-2">
            <v-btn
              v-if="install"
              color="primary"
              variant="flat"
              size="small"
              :to="settingsPaths.updatesStatusUpdate"
              @click="open = false"
            >
              {{ $t('common.details') }}
            </v-btn>
            <v-btn
              v-else-if="kind === 'release'"
              variant="text"
              size="small"
              :to="settingsPaths.updatesStatus"
              @click="open = false"
            >
              {{ $t('app.update_notification.open_firmware') }}
            </v-btn>
            <!-- A link, not a disabled button: Firmware shows the job that runs. -->
            <v-btn
              v-else-if="busyElsewhere"
              variant="outlined"
              size="small"
              :to="settingsPaths.updatesStatus"
              @click="open = false"
            >
              <template #prepend>
                <v-progress-circular
                  indeterminate
                  size="16"
                  width="2"
                  aria-hidden="true"
                />
              </template>
              {{ busyLabel }}
            </v-btn>
            <v-btn
              v-else
              variant="outlined"
              size="small"
              :loading="checking"
              :disabled="checking"
              @click="check"
            >
              {{ $t('settings.updates.status.check') }}
            </v-btn>
            <!-- A failed check is mostly the mirror's: its settings are where to look. -->
            <v-btn
              v-if="kind === 'error'"
              variant="text"
              size="small"
              :to="settingsPaths.updatesSettings"
              @click="open = false"
            >
              {{ $t('app.update_notification.settings') }}
            </v-btn>
          </div>
        </template>
      </v-card-text>
    </v-card>
  </v-menu>
</template>
