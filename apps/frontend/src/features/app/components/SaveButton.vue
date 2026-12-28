<script setup lang="ts">
import { computed, useId } from 'vue'
import { useTranslation } from 'i18next-vue'
import type { SaveState } from './saveState'

/**
 * A form's submit button: of a settings form, or in a drawer's footer, where
 * `form` (passed on to the button) names the form it submits.
 *
 * It shows the `state` that the form has decided on (`saveState`) and submits
 * when that is `ready`, or `invalid`: the form then does not save, but shows
 * what to correct. While the firewall checks the form's last edit it says so,
 * in the warning colour, as the answer may hold the save. It is never natively
 * disabled, as that would lose the keyboard focus: it has it after a save, when
 * the form is clean again, and may have it when a check fails.
 */
const props = defineProps<{
  state: SaveState
  /** Why it is `blocked`, in a tooltip on hover or keyboard focus. */
  hint?: string
  label?: string
}>()

const { t } = useTranslation()
const hintId = useId()
const isVerifying = computed(() => props.state === 'verifying')
const looksDisabled = computed(() => props.state !== 'ready' && !isVerifying.value)
const shownHint = computed(() => {
  if (props.state === 'invalid') return t('app.form.invalid_hint')
  return props.state === 'blocked' ? props.hint : undefined
})

/** Also blocks Enter in a field, which clicks the button. */
function block(event: MouseEvent) {
  if (props.state !== 'ready' && props.state !== 'invalid') event.preventDefault()
}
</script>

<template>
  <v-btn
    type="submit"
    :color="isVerifying ? 'warning' : 'primary'"
    variant="flat"
    :loading="state === 'saving'"
    :aria-disabled="state === 'ready' ? undefined : 'true'"
    :class="{ 'v-btn--disabled pointer-events-auto': looksDisabled }"
    @click="block"
  >
    <template
      v-if="isVerifying"
      #prepend
    >
      <v-spinner />
    </template>
    {{ isVerifying ? $t('app.form.verifying') : (label ?? $t('common.save')) }}
    <template v-if="shownHint">
      <!-- Hidden, so that it is not part of the button's name; a description may still point to it. -->
      <span
        :id="hintId"
        class="d-sr-only"
        aria-hidden="true"
        >{{ shownHint }}</span
      >
      <!-- For the eye: the button is described by the text above, not by the tooltip, which is only there while open. -->
      <v-tooltip
        activator="parent"
        location="top"
        :text="shownHint"
        :activator-props="{ 'aria-describedby': hintId }"
        aria-hidden="true"
      />
    </template>
  </v-btn>
</template>
