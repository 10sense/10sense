<script setup lang="ts">
import { mdiCheckCircle } from '@mdi/js'

/** That a check found nothing to install: a check and words, not colour alone. */
</script>

<template>
  <p class="mb-0">
    <v-icon
      :icon="mdiCheckCircle"
      class="text-success me-2"
      aria-hidden="true"
    />{{ $t('settings.updates.status.up_to_date') }}
  </p>
</template>
