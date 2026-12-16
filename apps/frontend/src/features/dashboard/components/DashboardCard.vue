<script setup lang="ts">
import { useId } from 'vue'
import { BAlert, BCard } from 'bootstrap-vue-next'
import type { ResourceError } from '../composables/useResource'

defineProps<{ title: string; error: ResourceError | null; loaded: boolean }>()

const titleId = useId()
</script>

<template>
  <BCard
    tag="section"
    class="h-100"
    :aria-labelledby="titleId"
  >
    <h2
      :id="titleId"
      class="text-title-large"
    >
      {{ title }}
    </h2>
    <!-- bootstrap-vue-next 1.5.0 bug: BAlert always sets tabindex="0" (an extra tab stop on a non-interactive element). -->
    <BAlert
      :model-value="!!error"
      variant="danger"
    >
      {{ error === 'denied' ? $t('dashboard.errors.denied') : $t('dashboard.errors.load') }}
    </BAlert>
    <slot v-if="loaded" />
    <p
      v-else-if="!error"
      class="mb-0"
    >
      {{ $t('dashboard.loading') }}
    </p>
  </BCard>
</template>
