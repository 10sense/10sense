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
  <DangerZoneSection
    :id="id"
    class="mt-5"
    :title="$t('services.common.danger_zone')"
  >
    <template
      v-if="$slots.default"
      #description
    >
      <slot />
    </template>
    <ActionError :action="action" />
    <template #actions>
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
    </template>
  </DangerZoneSection>
</template>
