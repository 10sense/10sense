<script setup lang="ts">
import { BAlert, BButton, BForm } from 'bootstrap-vue-next'
import type { Message } from '@shared/i18n/message'
import { useMessage } from '@/lib/useMessage'
import DetailSection from './DetailSection.vue'
import DisabledHint from './DisabledHint.vue'

/**
 * Width-limited form of a diagnostic tool page: an error alert (live
 * region), the fields (default slot) and one submit button that shows a busy
 * label while `busy`, and stays disabled while `invalid` (the form's own
 * checks fail, see `useLiveChecks`). Emits `submit`.
 */
withDefaults(
  defineProps<{
    submitLabel: string
    busyLabel: string
    busy?: boolean
    /** A check of the form's own fails: submit stays disabled. */
    invalid?: boolean
    error?: Message[] | null
    /**
     * Field errors the firewall returned; when present (and no `error`) a
     * summary is announced. Not those of the checks as the user types.
     */
    errors?: Record<string, string>
    /** Summary shown when fields are invalid; defaults to a generic one. */
    invalidText?: string
  }>(),
  {
    busy: false,
    invalid: false,
    error: null,
    errors: () => ({}),
    invalidText: undefined,
  }
)
const emit = defineEmits<{ submit: [] }>()
const { render } = useMessage()
</script>

<template>
  <div class="tool-form">
    <!-- bootstrap-vue-next 1.5.0 bug: BAlert always sets tabindex="0" (an extra tab stop on a non-interactive element). -->
    <!--
      bootstrap-vue-next 1.5.0 bug: a BAlert that is shown by turning model-value true gets its
      role and aria-live a frame after its content (useShowHide sets showRef in requestAnimationFrame),
      so the alert may not be announced. Mounted with model-value already true, it has them at once.
    -->
    <BAlert
      v-if="error"
      :model-value="true"
      variant="danger"
    >
      {{ render(error) }}
    </BAlert>
    <BAlert
      v-else-if="Object.keys(errors).length > 0"
      :model-value="true"
      variant="danger"
    >
      {{ invalidText ?? $t('app.tool_form.invalid') }}
    </BAlert>
    <BForm
      novalidate
      @submit.prevent="emit('submit')"
    >
      <DetailSection>
        <slot />
        <div class="align-self-start">
          <DisabledHint :hint="invalid ? $t('app.tool_form.invalid_hint') : undefined">
            <BButton
              type="submit"
              variant="primary"
              :disabled="busy || invalid"
            >
              {{ busy ? busyLabel : submitLabel }}
            </BButton>
          </DisabledHint>
        </div>
      </DetailSection>
    </BForm>
  </div>
</template>

<style scoped>
.tool-form {
  max-width: 32rem;
}
</style>
