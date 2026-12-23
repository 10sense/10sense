<script setup lang="ts">
import { pluginMode } from '@/lib/mode'
import { useId } from 'vue'
import type { ResourceError } from '../composables/useResource'

defineProps<{ title: string; error: ResourceError | null; loaded: boolean }>()

const titleId = useId()

// In plugin mode there is no API key: the privilege is the signed-in user's.
const denied = pluginMode ? 'dashboard.errors.denied_user' : 'dashboard.errors.denied'
</script>

<template>
  <section
    class="border rounded pa-4 h-100"
    :aria-labelledby="titleId"
  >
    <h2
      :id="titleId"
      class="text-title-large"
    >
      {{ title }}
    </h2>
    <v-alert
      :model-value="!!error"
      color="error"
      class="mb-3"
    >
      {{ error === 'denied' ? $t(denied) : $t('dashboard.errors.load') }}
    </v-alert>
    <slot v-if="loaded" />
    <p
      v-else-if="!error"
      class="mb-0"
    >
      {{ $t('dashboard.loading') }}
    </p>
  </section>
</template>
