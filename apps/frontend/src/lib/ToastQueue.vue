<script setup lang="ts">
import { mdiClose } from '@mdi/js'
import { toastState } from './toast'
</script>

<template>
  <!-- Top centre, below the top bar: a snackbar keeps out of the layout's bars. -->
  <v-snackbar-queue
    v-model="toastState.queued"
    location="top"
    variant="tonal"
    rounded
    :total-visible="5"
    closable
    :close-text="$t('app.toast.dismiss')"
  >
    <!-- A success message times out by itself; the others keep a dismiss button. -->
    <template #actions="{ item, props }">
      <v-btn
        v-if="item.color !== 'success'"
        v-bind="props"
        :text="undefined"
        :icon="mdiClose"
        :aria-label="$t('app.toast.dismiss')"
        variant="text"
      />
    </template>
  </v-snackbar-queue>
</template>
