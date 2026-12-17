<script setup lang="ts">
import { actionOf, toastState } from './toast'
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
    <template #actions="{ item, props }">
      <v-btn
        v-if="actionOf(item)"
        :text="actionOf(item)?.text"
        @click="
          () => {
            void actionOf(item)?.run()
            props.onClick()
          }
        "
      />
      <v-btn v-bind="props" />
    </template>
  </v-snackbar-queue>
</template>
