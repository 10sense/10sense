<script setup lang="ts">
import { useId } from 'vue'
import { mdiCircleHalfFull } from '@mdi/js'
import ThemeSelector from '../ThemeSelector.vue'

/** The theme and the background's colour, in a menu of the top bar. */
const id = useId()
</script>

<template>
  <v-menu
    location="bottom end"
    :close-on-content-click="false"
  >
    <template #activator="{ props: activator }">
      <v-btn
        v-bind="{ ...activator, 'aria-haspopup': 'dialog' }"
        variant="text"
        size="small"
        :aria-label="$t('settings.general.tabs.appearance')"
        :icon="mdiCircleHalfFull"
      />
    </template>

    <v-card
      role="dialog"
      :aria-label="$t('settings.general.tabs.appearance')"
      width="20rem"
    >
      <v-card-text>
        <ThemeSelector
          :id-prefix="id"
          :tints-per-row="3"
        />
      </v-card-text>
    </v-card>
  </v-menu>
</template>
