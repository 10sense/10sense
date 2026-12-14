<script setup lang="ts">
import { computed, ref } from 'vue'
import { BButton, BFormCheckbox, type ButtonVariant } from 'bootstrap-vue-next'
import ConfirmPopover from '@/features/app/components/ConfirmPopover.vue'
import type { MockAction } from '../types'

/**
 * A row of sample buttons. An action with `confirm` asks in the shell's
 * confirmation popover; Proceed does nothing. Danger actions are drawn as
 * danger (filled in a danger zone), not by colour alone: their labels name
 * the effect.
 */
const props = withDefaults(
  defineProps<{ actions: MockAction[]; variant?: ButtonVariant; danger?: boolean }>(),
  { variant: 'outline-secondary', danger: false }
)

const variantOf = (danger: boolean): ButtonVariant =>
  props.danger ? 'danger' : danger ? 'outline-danger' : props.variant
/** The switches that were changed, by label. */
const switched = ref<Record<string, boolean>>({})
const items = computed(() =>
  props.actions.map((action) => {
    const a = typeof action === 'string' ? { label: action } : action
    return {
      label: a.label,
      toggle: 'toggle' in a ? a.toggle : undefined,
      confirm: 'confirm' in a ? a.confirm : undefined,
      to: 'to' in a ? a.to : undefined,
      disabled: 'disabled' in a && a.disabled === true,
      variant: 'to' in a && a.to ? 'primary' : variantOf('danger' in a && a.danger === true),
    }
  })
)
</script>

<template>
  <div class="d-flex flex-wrap align-items-center gap-2">
    <template
      v-for="item in items"
      :key="item.label"
    >
      <BFormCheckbox
        v-if="item.toggle !== undefined"
        :model-value="switched[item.label] ?? item.toggle"
        switch
        @update:model-value="switched[item.label] = Boolean($event)"
      >
        {{ item.label }}
      </BFormCheckbox>
      <ConfirmPopover
        v-else-if="item.confirm"
        :title="item.confirm.title"
        :message="item.confirm.message"
        :confirm-label="item.confirm.proceed"
        placement="top"
      >
        <template #target="{ triggerAttrs }">
          <BButton
            size="sm"
            :variant="item.variant"
            :disabled="item.disabled"
            v-bind="triggerAttrs"
          >
            {{ item.label }}
          </BButton>
        </template>
      </ConfirmPopover>
      <BButton
        v-else
        :to="item.to"
        size="sm"
        :variant="item.variant"
        :disabled="item.disabled"
      >
        {{ item.label }}
      </BButton>
    </template>
  </div>
</template>
