<script setup lang="ts">
import { mdiSync } from '@mdi/js'

/** Reloads what the page shows. An icon only; while loading, Vuetify's button loader. */
defineProps<{ loading?: boolean; disabled?: boolean }>()
const emit = defineEmits<{ click: [] }>()
</script>

<template>
  <v-tooltip
    :text="$t('common.refresh')"
    location="top"
  >
    <template #activator="{ props: activator }">
      <v-icon-button
        v-bind="activator"
        :disabled="disabled || loading"
        :aria-label="$t('common.refresh')"
        @click="emit('click')"
        :icon="mdiSync"
        :loading="loading"
      />
    </template>
  </v-tooltip>
</template>
