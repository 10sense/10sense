<script setup lang="ts">
import { mdiMenuDown, mdiSync } from '@mdi/js'

/**
 * Reloads what the page shows. An icon only, a spinner while loading. Given
 * `v-model:auto-refresh`, a split button: its menu turns auto refresh on and off.
 */
defineProps<{ loading?: boolean; disabled?: boolean }>()
const emit = defineEmits<{ click: [] }>()
// The default tells "not given" from off.
const autoRefresh = defineModel<boolean | undefined>('autoRefresh', { default: undefined })
</script>

<template>
  <div class="d-inline-flex">
    <v-tooltip
      :text="$t('common.refresh')"
      location="top"
    >
      <template #activator="{ props: activator }">
        <v-icon-button
          v-bind="activator"
          :class="{ 'rounded-e-0': autoRefresh !== undefined }"
          :disabled="disabled || loading"
          :loading="loading"
          :aria-label="$t('common.refresh')"
          @click="emit('click')"
          :icon="mdiSync"
        />
      </template>
    </v-tooltip>
    <v-menu
      v-if="autoRefresh !== undefined"
      location="bottom end"
      :close-on-content-click="false"
    >
      <template #activator="{ props: activator }">
        <!-- As wide as its arrow. -->
        <v-icon-button
          v-bind="{ ...activator, 'aria-haspopup': 'dialog' }"
          :icon="mdiMenuDown"
          width="auto"
          class="rounded-s-0 border-s"
          :aria-label="$t('common.refresh_options')"
          :title="$t('common.refresh_options')"
        />
      </template>
      <v-card
        role="dialog"
        :aria-label="$t('common.refresh_options')"
        class="px-3 py-1"
      >
        <v-switch
          v-model="autoRefresh"
          class="text-no-wrap"
          :label="$t('common.auto_refresh')"
          hide-details
        />
      </v-card>
    </v-menu>
  </div>
</template>
