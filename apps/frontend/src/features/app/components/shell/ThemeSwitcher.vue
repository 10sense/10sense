<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { mdiCircleHalfFull } from '@mdi/js'
import { useShellStore } from '../../stores/shellStore'

/** Toggles the light and dark theme; the shell store keeps the choice. */
const shell = useShellStore()
const { dark } = storeToRefs(shell)
</script>

<template>
  <v-tooltip
    :text="$t('app.top_bar.dark_theme')"
    location="bottom"
  >
    <template #activator="{ props: activator }">
      <v-btn
        v-bind="activator"
        class="border-0"
        variant="outlined"
        size="small"
        :aria-pressed="dark"
        :aria-label="$t('app.top_bar.dark_theme')"
        :icon="mdiCircleHalfFull"
        @click="shell.toggleTheme()"
      />
    </template>
  </v-tooltip>
</template>
