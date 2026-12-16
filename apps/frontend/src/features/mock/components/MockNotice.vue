<script setup lang="ts">
import { severityColor } from '@/features/app/components/table/status'
import MockActions from './MockActions.vue'
import type { MockNotice } from '../types'

/** A sample message box with optional buttons: a static notice, not a live region. */
defineProps<{ notice: MockNotice }>()
</script>

<template>
  <v-alert
    :model-value="true"
    :color="severityColor(notice.variant ?? 'info')"
    role="note"
    class="mb-3"
  >
    <p :class="notice.actions ? 'mb-2' : 'mb-0'">{{ notice.text }}</p>
    <MockActions
      v-if="notice.actions"
      :actions="notice.actions"
    />
  </v-alert>
</template>
