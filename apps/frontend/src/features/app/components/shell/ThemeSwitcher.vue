<script setup lang="ts">
import { mergeProps, useId } from 'vue'
import { mdiCircleHalfFull } from '@mdi/js'
import ThemeSelector from '../ThemeSelector.vue'

/** The theme and the background's colour, in a menu of the top bar. */
const id = useId()
const titleId = `${id}-title`
</script>

<template>
  <v-menu
    location="bottom end"
    :close-on-content-click="false"
  >
    <template #activator="{ props: menu }">
      <v-tooltip
        :text="$t('app.top_bar.appearance')"
        location="bottom"
      >
        <template #activator="{ props: tooltip }">
          <v-btn
            v-bind="mergeProps(menu, tooltip, { 'aria-haspopup': 'dialog' })"
            variant="text"
            size="small"
            :aria-label="$t('app.top_bar.appearance')"
            :icon="mdiCircleHalfFull"
          />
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
        {{ $t('app.top_bar.appearance') }}
      </v-card-title>
      <v-card-text>
        <ThemeSelector :id-prefix="id" />
      </v-card-text>
    </v-card>
  </v-menu>
</template>
