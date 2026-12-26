<script setup lang="ts">
import { computed, useId } from 'vue'

/**
 * A form's submit button: of a settings form, or in a drawer's footer, where
 * `form` (passed on to the button) names the form it submits.
 *
 * It does not submit while the form saves (`busy`: it shows that it works), has
 * no edits (`clean`), cannot be saved (`disabled`, with a `hint` that says why)
 * or the firewall checks its last edit (`verifying`): it then says so, in the
 * warning colour, as the answer may hold the save. It is never natively
 * disabled, as that would lose the keyboard focus: it has it after a save, when
 * the form is clean again, and may have it when a check fails.
 */
const props = defineProps<{
  busy: boolean
  /** Cannot be saved as it is, e.g. a check fails. */
  disabled?: boolean
  /** Why it is `disabled`, in a tooltip on hover or keyboard focus. */
  hint?: string
  label?: string
  /** The form has no edits: nothing to save. */
  clean?: boolean
  /** The firewall is checking the form's last edit. */
  verifying?: boolean
}>()

const hintId = useId()
/** Looks disabled. */
const idle = computed(() => props.busy || props.clean || props.disabled)
const checking = computed(() => props.verifying && !idle.value)
const shownHint = computed(() => (props.disabled && !props.busy ? props.hint : undefined))

/** Also blocks Enter in a field, which clicks the button. */
function block(event: MouseEvent) {
  if (idle.value || checking.value) event.preventDefault()
}
</script>

<template>
  <v-btn
    type="submit"
    :color="checking ? 'warning' : 'primary'"
    variant="flat"
    :loading="busy"
    :aria-disabled="idle || checking ? 'true' : undefined"
    :class="{ 'v-btn--disabled pointer-events-auto': idle }"
    @click="block"
  >
    <template
      v-if="checking"
      #prepend
    >
      <v-spinner />
    </template>
    {{ checking ? $t('app.form.verifying') : (label ?? $t('common.save')) }}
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
