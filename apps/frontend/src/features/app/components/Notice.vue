<script setup lang="ts">
import { computed } from 'vue'
import { mdiAlert, mdiAlertCircle, mdiInformation } from '@mdi/js'

/**
 * A message next to the content, as part of the page: the slot is its text.
 * It is not announced, so do not use it for what happens while the user is on
 * the page.
 *
 * - `Notice`: something to know about what is shown, e.g. "This certificate has
 *   no private key."
 * - `StateNotice`: instead of the content, which is loading, missing or failed.
 * - `ApiNotice`: the firewall has no API for what is shown disabled. The
 *   settings page and cards add it themselves.
 *
 * A v-alert with `role="note"` in place of its own `role="alert"`: it is not a
 * live region.
 */
// eslint-plugin-vue wants two words, in case HTML gets a <notice>.
defineOptions({ name: 'SettingsNotice' })
const props = withDefaults(
  defineProps<{ variant?: 'info' | 'warning' | 'danger' | 'secondary' }>(),
  { variant: 'info' }
)
defineSlots<{
  default(): unknown
  /**
   * Under the text: buttons with the `secondary` variant. The outline
   * variants have too little contrast on the notice's background.
   */
  actions?(): unknown
}>()

/** `secondary` is a plain remark, without a meaning that only its colour would tell. */
const icons = {
  info: mdiInformation,
  warning: mdiAlert,
  danger: mdiAlertCircle,
  secondary: undefined,
}
const icon = computed(() => icons[props.variant])
const colors = { info: 'info', warning: 'warning', danger: 'error', secondary: undefined }
</script>

<template>
  <v-alert
    :color="colors[variant]"
    role="note"
    class="mb-3"
  >
    <p class="mb-0">
      <span
        v-if="variant !== 'secondary' && icon"
        class="me-2"
        role="img"
        :aria-label="$t(`settings.common.notice.variants.${variant}`)"
        ><v-icon
          :icon="icon"
          aria-hidden="true"
      /></span>
      <slot />
    </p>
    <div
      v-if="$slots.actions"
      class="d-flex flex-wrap gap-2 mt-2"
    >
      <slot name="actions" />
    </div>
  </v-alert>
</template>
