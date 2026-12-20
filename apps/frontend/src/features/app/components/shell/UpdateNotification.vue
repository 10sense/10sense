<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import { mdiCloudQuestionOutline, mdiNewBox, mdiUpdate } from '@mdi/js'
import { checkUpdatesPath, settingsPaths } from '@/features/settings/paths'
import { useUpdateNewsStore } from '../../stores/updateNewsStore'

/**
 * What the firewall's update status offers (useUpdateNews polls it), linked to
 * Settings > Updates, in three looks that differ by icon, not by colour alone:
 * something to install now (a major release or updates) has a badge; news of
 * a release that the last check does not know yet has none; no check result
 * (`unchecked`) is the least prominent. Nothing is shown otherwise.
 */
const store = useUpdateNewsStore()
const { t } = useTranslation()

const news = computed(() => store.news)
const install = computed(() => news.value.kind === 'upgrade' || news.value.kind === 'updates')
// The update detail offers the install. Otherwise only a check tells more, so
// the Status page runs one when opened from here.
const to = computed(() => (install.value ? settingsPaths.updatesStatusUpdate : checkUpdatesPath))
const icon = computed(() =>
  install.value ? mdiUpdate : news.value.kind === 'release' ? mdiNewBox : mdiCloudQuestionOutline
)
const label = computed(() => {
  const { kind, version } = news.value
  if (kind === 'release') return t('app.update_news.release', { version })
  if (kind === 'unchecked') return t('app.update_news.unchecked')
  if (kind === 'upgrade') {
    return version
      ? t('app.update_news.upgrade_version', { version })
      : t('app.update_news.upgrade')
  }
  return version ? t('app.update_news.updates_version', { version }) : t('app.update_news.updates')
})
</script>

<template>
  <v-tooltip
    v-if="news.kind !== 'none'"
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
            :class="{ 'text-medium-emphasis': news.kind === 'unchecked' }"
          />
        </v-btn>
      </v-badge>
    </template>
  </v-tooltip>
</template>
