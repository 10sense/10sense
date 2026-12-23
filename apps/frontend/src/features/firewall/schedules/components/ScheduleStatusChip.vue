<script setup lang="ts">
import { useTranslation } from 'i18next-vue'
import type { ScheduleStatus } from '../stores/schedules'

/**
 * Whether rules with the schedule apply now. Inactive is as normal as active, so
 * neutral; a schedule without time ranges always applies, which is rarely meant.
 */
defineProps<{ status: ScheduleStatus }>()
const { t } = useTranslation()

const colors = { active: 'success', inactive: undefined, always: 'warning' }
</script>

<template>
  <v-status-chip :color="colors[status]">
    {{ t(`firewall.schedules.status.${status}`) }}
  </v-status-chip>
</template>
