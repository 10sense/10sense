<script setup lang="ts">
import { computed } from 'vue'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import {
  faCircleExclamation,
  faCircleInfo,
  faTriangleExclamation,
} from '@fortawesome/free-solid-svg-icons'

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
 * Not a BAlert: in bootstrap-vue-next 1.5.0 that is always a live region and a
 * tab stop.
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
  info: faCircleInfo,
  warning: faTriangleExclamation,
  danger: faCircleExclamation,
  secondary: undefined,
}
const icon = computed(() => icons[props.variant])
</script>

<template>
  <div
    class="alert mb-3"
    :class="`alert-${variant}`"
  >
    <p class="mb-0">
      <span
        v-if="variant !== 'secondary' && icon"
        class="me-2"
        role="img"
        :aria-label="$t(`settings.common.notice.variants.${variant}`)"
        ><FontAwesomeIcon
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
  </div>
</template>
