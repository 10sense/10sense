<script setup lang="ts">
import ActionError from '@/features/app/components/ActionError.vue'
import ConfirmingButton from '../ConfirmingButton.vue'
import DangerZoneSection from '../DangerZoneSection.vue'
import type { ActionSlice } from '@/store/slices'

/**
 * The danger zone of a record: removes it once confirmed. Emits `confirm`; the
 * caller runs `action`. A record that cannot be removed disables the button,
 * and the default slot says why.
 */
defineProps<{
  id: string
  action: Pick<ActionSlice<never[]>, 'busy' | 'error' | 'clear' | 'attach'>
  title: string
  message: string
  label: string
  disabled?: boolean
}>()
const emit = defineEmits<{ confirm: [] }>()
defineSlots<{ default?(): unknown }>()
</script>

<template>
  <DangerZoneSection :aria-labelledby="id" class="mt-5">
    <h2
      :id="id"
      class="text-title-medium text-error mb-3 mt-0 "
    >
      {{ $t('services.common.danger_zone') }}
    </h2>
    <ActionError :action="action" />
    <div>
      <ConfirmingButton
        color="error"
        variant="flat"
        size="small"
        :title="title"
        :message="message"
        :confirm-label="label"
        :loading="action.busy"
        :disabled="disabled"
        @confirm="emit('confirm')"
      >
        {{ label }}
      </ConfirmingButton>
    </div>
    <p
      v-if="$slots.default"
      class="text-body-small text-medium-emphasis mt-2 mb-0"
    >
      <slot />
    </p>
  </DangerZoneSection>
</template>
