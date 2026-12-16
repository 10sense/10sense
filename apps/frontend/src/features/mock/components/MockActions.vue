<script setup lang="ts">
import { computed, ref } from 'vue'
import { BFormCheckbox } from 'bootstrap-vue-next'
import ConfirmPopover from '@/features/app/components/ConfirmPopover.vue'
import type { MockAction } from '../types'

/**
 * A row of sample buttons. An action with `confirm` asks in the shell's
 * confirmation popover; Proceed does nothing. Danger actions are drawn as
 * danger (filled in a danger zone), not by colour alone: their labels name
 * the effect.
 */
const props = withDefaults(
  /** `color`: of the outlined buttons, none by default. */
  defineProps<{ actions: MockAction[]; color?: string; danger?: boolean }>(),
  { color: undefined, danger: false }
)

type Button = { color?: string; variant: 'flat' | 'outlined' }
const buttonOf = (danger: boolean): Button =>
  props.danger
    ? { color: 'error', variant: 'flat' }
    : danger
      ? { color: 'error', variant: 'outlined' }
      : { color: props.color, variant: 'outlined' }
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
      button:
        'to' in a && a.to
          ? ({ color: 'primary', variant: 'flat' } as Button)
          : buttonOf('danger' in a && a.danger === true),
    }
  })
)
</script>

<template>
  <div class="d-flex flex-wrap align-center ga-2">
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
          <v-btn
            size="small"
            v-bind="{ ...item.button, ...triggerAttrs }"
            :disabled="item.disabled"
          >
            {{ item.label }}
          </v-btn>
        </template>
      </ConfirmPopover>
      <v-btn
        v-else
        :to="item.to"
        size="small"
        v-bind="item.button"
        :disabled="item.disabled"
      >
        {{ item.label }}
      </v-btn>
    </template>
  </div>
</template>
