<script setup lang="ts">
import { useMessage } from '@/lib/useMessage'
import { useActionError, type FailingAction } from '../composables/useActionError'

/**
 * Why an action (an `actionSlice` of a store) failed: in a card's `notice` slot,
 * next to the button, or above a table. Render it without a `v-if`, so that the
 * error appears in a live region that is already there. Without one on screen the
 * failure is notified.
 */
const props = defineProps<{ action: FailingAction }>()

const { render } = useMessage()
const { error } = useActionError(() => props.action)
</script>

<template>
  <div role="alert">
    <v-alert
      v-if="error"
      color="error"
      role="none"
      class="mb-3"
    >
      {{ render(error) }}
    </v-alert>
  </div>
</template>
