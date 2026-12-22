<script setup lang="ts">
import { settingsPaths } from '@/features/settings/paths'
import WidgetFrame from '../components/WidgetFrame.vue'
import { useWidgetPoll } from '../composables/useWidgetPoll'
import type { WidgetProps } from './tile'
import { loadPicture } from './data'

/**
 * Picture.js: the system's picture, set under General: Appearance. Upstream
 * reads it once and shows no title; here it is read every hour and keeps the
 * frame's title, which names the tile.
 */
defineProps<WidgetProps>()

const { data, error } = useWidgetPoll(loadPicture, 3600)
</script>

<template>
  <WidgetFrame
    :error="error"
    :loaded="data !== null"
  >
    <v-img
      v-if="data"
      :src="data"
      :alt="$t('dashboard.picture.alt')"
      max-height="40rem"
    />
    <p
      v-else
      class="mb-0"
    >
      <RouterLink :to="settingsPaths.generalAppearance">{{
        $t('dashboard.picture.none')
      }}</RouterLink>
    </p>
  </WidgetFrame>
</template>
