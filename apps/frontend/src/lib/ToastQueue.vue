<script setup lang="ts">
import { mdiClose } from '@mdi/js'
import { toastState } from './toast'
</script>

<template>
  <!-- Top centre, below the top bar (`.toast-queue` in main.css). -->
  <v-snackbar-queue
    v-model="toastState.queued"
    class="toast-queue"
    location="top"
    variant="tonal"
    rounded
    :total-visible="5"
    closable
    :close-text="$t('app.toast.dismiss')"
  >
    <template #actions="{ props }">
      <v-btn
        v-bind="props"
        :text="undefined"
        :icon="mdiClose"
        :aria-label="$t('app.toast.dismiss')"
        variant="text"
      />
    </template>
  </v-snackbar-queue>
</template>
