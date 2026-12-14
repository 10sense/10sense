<script setup lang="ts">
import ActionError from '@/features/settings/components/common/ActionError.vue'
import ConfirmingButton from '../ConfirmingButton.vue'
import DangerZoneSection from '../DangerZoneSection.vue'
import type { ActionSlice } from '@/store/slices'

/** The danger zone of a record: removes it once confirmed. Emits `confirm`; the caller runs `action`. */
defineProps<{
  id: string
  action: Pick<ActionSlice<never[]>, 'busy' | 'error' | 'clear' | 'attach'>
  title: string
  message: string
  label: string
}>()
const emit = defineEmits<{ confirm: [] }>()
</script>

<template>
  <DangerZoneSection :aria-labelledby="id">
    <h2
      :id="id"
      class="fs-6 fw-semibold mb-3"
    >
      {{ $t('services.common.danger_zone') }}
    </h2>
    <ActionError :action="action" />
    <div>
      <ConfirmingButton
        variant="danger"
        size="sm"
        :title="title"
        :message="message"
        :confirm-label="label"
        :loading="action.busy"
        @confirm="emit('confirm')"
      >
        {{ label }}
      </ConfirmingButton>
    </div>
  </DangerZoneSection>
</template>
