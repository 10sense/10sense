<script setup lang="ts">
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
  />
</template>
