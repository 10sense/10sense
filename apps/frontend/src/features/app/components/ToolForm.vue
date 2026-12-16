<script setup lang="ts">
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
    <v-alert
      v-if="error"
      color="error"
      class="mb-3"
    >
      {{ render(error) }}
    </v-alert>
    <v-alert
      v-else-if="Object.keys(errors).length > 0"
      color="error"
      class="mb-3"
    >
      {{ invalidText ?? $t('app.tool_form.invalid') }}
    </v-alert>
    <v-form
      novalidate
      @submit.prevent="emit('submit')"
    >
      <DetailSection>
        <slot />
        <div class="align-self-start">
          <DisabledHint :hint="invalid ? $t('app.tool_form.invalid_hint') : undefined">
            <v-btn
              type="submit"
              color="primary"
              variant="flat"
              :disabled="busy || invalid"
            >
              {{ busy ? busyLabel : submitLabel }}
            </v-btn>
          </DisabledHint>
        </div>
      </DetailSection>
    </v-form>
  </div>
</template>

<style scoped>
.tool-form {
  max-width: 32rem;
}
</style>
