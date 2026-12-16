<script setup lang="ts">
import DangerZoneSection from '@/features/app/components/DangerZoneSection.vue'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import type { ActionSlice } from '@/store/slices'

/** The danger zone of a page or drawer: a button that erases something. */
defineProps<{
  action: ActionSlice<never[]>
  title: string
  message: string
  confirmLabel: string
  /** While what it belongs to is loading. */
  disabled?: boolean
}>()
const emit = defineEmits<{ confirm: [] }>()
defineSlots<{
  /** The button's label. */
  default(): unknown
}>()
</script>

<template>
  <DangerZoneSection class="reset-section mt-4">
    <h2 class="text-body-large font-weight-semibold mb-3">
      {{ $t('reporting.common.danger_zone') }}
    </h2>
    <ActionError :action="action" />
    <div>
      <ConfirmingButton
        color="error"
        variant="flat"
        size="small"
        :title="title"
        :message="message"
        :confirm-label="confirmLabel"
        :loading="action.busy"
        :disabled="disabled"
        @confirm="emit('confirm')"
      >
        <slot />
      </ConfirmingButton>
    </div>
  </DangerZoneSection>
</template>

<style scoped>
.reset-section {
  max-width: 40rem;
}
</style>
