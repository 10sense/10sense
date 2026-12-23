<script setup lang="ts">
import { mdiWeatherNight, mdiWeatherSunny } from '@mdi/js'
import { useFieldText } from '../composables/useFieldText'
import { useShellStore } from '../stores/shellStore'
import FieldFrame from './form/FieldFrame.vue'
import TintField from './TintField.vue'

/**
 * How the app looks in this browser: the light or dark theme, and the background's
 * colour. On General / Appearance and in the top bar's menu.
 */
defineProps<{
  /** Starts the ids of its fields: it can be on the page twice. */
  idPrefix: string
  /** Colours in a row, where there is no room for all of them in one. */
  tintsPerRow?: number
}>()

const shell = useShellStore()
const text = useFieldText('settings.general.appearance')
</script>

<template>
  <FieldFrame
    :id="`${idPrefix}-theme`"
    :label="text.label('theme')"
    :help="text.help('theme')"
  >
    <v-btn-toggle
      :id="`${idPrefix}-theme`"
      v-model="shell.dark"
      mandatory
      divided
      variant="outlined"
      density="compact"
      role="group"
      :aria-labelledby="`${idPrefix}-theme-label`"
      :aria-describedby="`${idPrefix}-theme-help`"
    >
      <!-- Each in its theme's own colours, whichever is in use. -->
      <v-btn
        :value="false"
        theme="light"
        variant="flat"
        color="surface"
        :aria-pressed="!shell.dark"
        :prepend-icon="mdiWeatherSunny"
        :text="$t('settings.general.appearance.light')"
      />
      <v-btn
        :value="true"
        theme="dark"
        variant="flat"
        color="surface"
        :aria-pressed="shell.dark"
        :prepend-icon="mdiWeatherNight"
        :text="$t('settings.general.appearance.dark')"
      />
    </v-btn-toggle>
  </FieldFrame>
  <TintField
    :id="`${idPrefix}-tint`"
    v-model="shell.tint"
    :label="$t('settings.general.appearance.tint.label')"
    :help="$t('settings.general.appearance.tint.help')"
    :per-row="tintsPerRow"
  />
</template>
