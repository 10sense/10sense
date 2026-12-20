<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import { mdiNewBox, mdiUpdate } from '@mdi/js'
import { settingsPaths } from '@/features/settings/paths'
import { useUpdateNewsStore } from '../../stores/updateNewsStore'

/**
 * What the firewall's update status offers (useUpdateNews polls it), linked to
 * Settings > Updates. Something to install now (a major release or updates)
 * has its own icon and a badge; news of a release that the last check does not
 * know yet has another icon and none. Nothing is shown otherwise.
 */
const store = useUpdateNewsStore()
const { t } = useTranslation()

const news = computed(() => store.news)
const install = computed(() => news.value.kind === 'upgrade' || news.value.kind === 'updates')
// The update detail offers the install; for a release only the Status page's check helps.
const to = computed(() =>
  install.value ? settingsPaths.updatesStatusUpdate : settingsPaths.updatesStatus
)
const label = computed(() => {
  const { kind, version } = news.value
  if (kind === 'release') return t('app.update_news.release', { version })
  if (kind === 'upgrade') {
    return version
      ? t('app.update_news.upgrade_version', { version })
      : t('app.update_news.upgrade')
  }
  return version ? t('app.update_news.updates_version', { version }) : t('app.update_news.updates')
})
</script>

<template>
  <v-btn
    v-if="news.kind !== 'none'"
    :to="to"
    variant="text"
    size="small"
    icon
    :aria-label="label"
    :title="label"
  >
    <v-badge
      :model-value="install"
      color="warning"
      dot
      aria-hidden="true"
    >
      <v-icon :icon="install ? mdiUpdate : mdiNewBox" />
    </v-badge>
  </v-btn>
</template>
