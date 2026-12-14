<script setup lang="ts">
import { BAlert } from 'bootstrap-vue-next'
import MockActions from './MockActions.vue'
import type { MockNotice } from '../types'

/**
 * A sample message box with optional buttons.
 *
 * bootstrap-vue-next 1.5.0: BAlert always renders `role` ("alert", or
 * "status" with `is-status`), `aria-live` and `tabindex="0"`, so even a static
 * notice is a live region and a tab stop. `is-status` keeps it polite.
 */
defineProps<{ notice: MockNotice }>()
</script>

<template>
  <BAlert
    :model-value="true"
    :variant="notice.variant ?? 'info'"
    is-status
    class="mb-3"
  >
    <p :class="notice.actions ? 'mb-2' : 'mb-0'">{{ notice.text }}</p>
    <MockActions
      v-if="notice.actions"
      :actions="notice.actions"
    />
  </BAlert>
</template>
