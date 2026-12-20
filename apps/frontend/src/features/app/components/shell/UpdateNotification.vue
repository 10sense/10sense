<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import { mdiCloudQuestionOutline, mdiNewBox, mdiUpdate } from '@mdi/js'
import { checkUpdatesPath, settingsPaths } from '@/features/settings/paths'
import { useUpdateAvailabilityStore } from '../../stores/updateAvailabilityStore'

/**
 * What the firewall's update status offers (useUpdateAvailability polls it), linked to
 * Settings > Updates, in three looks that differ by icon, not by colour alone:
 * something to install now (a major release or updates) has a badge; a newer
 * release that the last check does not know yet has none; no check result
 * (`unchecked`) is the least prominent. Nothing is shown otherwise.
 */
const store = useUpdateAvailabilityStore()
const { t } = useTranslation()

const availability = computed(() => store.availability)
const install = computed(
  () => availability.value.kind === 'upgrade' || availability.value.kind === 'updates'
)
// The update detail offers the install. Otherwise only a check tells more, so
// the Status page runs one when opened from here.
const to = computed(() => (install.value ? settingsPaths.updatesStatusUpdate : checkUpdatesPath))
const icon = computed(() =>
  install.value
    ? mdiUpdate
    : availability.value.kind === 'release'
      ? mdiNewBox
      : mdiCloudQuestionOutline
)
const label = computed(() => {
  const { kind, version } = availability.value
  if (kind === 'release') return t('app.update_notification.release', { version })
  if (kind === 'unchecked') return t('app.update_notification.unchecked')
  if (kind === 'upgrade') {
    return version
      ? t('app.update_notification.upgrade_version', { version })
      : t('app.update_notification.upgrade')
  }
  return version
    ? t('app.update_notification.updates_version', { version })
    : t('app.update_notification.updates')
})
</script>

<template>
  <v-tooltip
    v-if="availability.kind !== 'none'"
    :text="label"
    location="bottom"
  >
    <template #activator="{ props: activator }">
      <!-- Around the button, not its icon: the button's overflow would clip the dot.
           The dot is Vuetify's polite status: it says what the button says. -->
      <v-badge
        :model-value="install"
        color="warning"
        dot
        :label="label"
      >
        <v-btn
          v-bind="activator"
          :to="to"
          variant="text"
          size="small"
          icon
          :aria-label="label"
        >
          <v-icon
            :icon="icon"
            :class="{ 'text-medium-emphasis': availability.kind === 'unchecked' }"
          />
        </v-btn>
      </v-badge>
    </template>
  </v-tooltip>
</template>
