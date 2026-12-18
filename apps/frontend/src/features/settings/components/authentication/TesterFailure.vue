<script setup lang="ts">
import { mdiCloseCircle } from '@mdi/js'

/** Card list of a failed authentication test: the outcome in the header, then why. */
defineProps<{
  /** Whom the test was about. */
  name: string
  errors: string[]
}>()
</script>

<template>
  <v-card
    variant="text"
    class="border-error border-opacity-100"
  >
    <v-card-item>
      <v-card-title
        tag="p"
        class="text-wrap text-error"
      >
        <v-icon
          :icon="mdiCloseCircle"
          class="me-2"
        />
        {{ $t('settings.authentication.tester.failed', { name }) }}
      </v-card-title>
    </v-card-item>
    <v-divider />
    <v-list
      bg-color="transparent"
      density="compact"
      :lines="false"
    >
      <v-list-item
        v-for="error in errors"
        :key="error"
      >
        <v-list-item-title class="text-wrap text-break">{{ error }}</v-list-item-title>
      </v-list-item>
    </v-list>
  </v-card>
</template>
