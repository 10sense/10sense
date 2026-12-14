<script setup lang="ts">
import { computed, inject, useId } from 'vue'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faTriangleExclamation } from '@fortawesome/free-solid-svg-icons'
import ApiNotice from './ApiNotice.vue'
import { tabNoticeKey } from './apiNotice'

/**
 * One card of a settings tab or drawer. With fields (the default slot) it is a
 * fieldset, otherwise a section with a heading.
 *
 * A disabled card is always a fieldset: that disables every control in it, the
 * buttons included, as the form fields cannot be disabled one by one. On a
 * static tab (`SettingsPage no-api`) every card is disabled and described by the
 * tab's notice, so `disabled` is only for a single card without an API.
 */
const props = defineProps<{
  title: string
  /** Names the card for screen readers only, where the page around it says enough. */
  titleHidden?: boolean
  /** A sentence under the title. */
  description?: string
  /** The firewall has no API for this card: disables it and says so. */
  disabled?: boolean
  /** Holds destructive actions. Give those the `outline-danger` variant. */
  danger?: boolean
}>()
const slots = defineSlots<{
  /** The card's form fields. */
  default?(): unknown
  /** The heading's content with markup; `title` stays its plain text. */
  title?(): unknown
  /** A message above the content, e.g. a `BAlert`. */
  notice?(): unknown
  /** Read-only content, e.g. an `InfoList`. */
  info?(): unknown
  /** Buttons, with the `outline-secondary` variant. */
  actions?(): unknown
}>()

const id = useId()
const tabNotice = inject(tabNoticeKey, undefined)

const isDisabled = computed(() => props.disabled || tabNotice?.value !== undefined)
const noticeId = computed(() => tabNotice?.value ?? `${id}-notice`)
const describedBy = computed(
  () =>
    [props.description && `${id}-description`, isDisabled.value && noticeId.value]
      .filter(Boolean)
      .join(' ') || undefined
)
// Not a computed: slots are not reactive.
const isFieldset = () => isDisabled.value || slots.default !== undefined
</script>

<template>
  <component
    :is="isFieldset() ? 'fieldset' : 'section'"
    class="settings-card card card-body mb-3"
    :class="{ 'border-danger': danger }"
    :disabled="isDisabled"
    :aria-labelledby="isFieldset() ? undefined : `${id}-title`"
    :aria-describedby="describedBy"
  >
    <component
      :is="isFieldset() ? 'legend' : 'h2'"
      :id="`${id}-title`"
      class="fs-6 fw-semibold mb-3"
      :class="{ 'visually-hidden': titleHidden }"
    >
      <span
        v-if="danger"
        class="text-danger me-1"
        role="img"
        :aria-label="$t('settings.common.card.danger')"
        ><FontAwesomeIcon
          :icon="faTriangleExclamation"
          aria-hidden="true"
      /></span>
      <slot name="title">{{ title }}</slot>
    </component>
    <p
      v-if="description"
      :id="`${id}-description`"
      class="small text-body-secondary"
    >
      {{ description }}
    </p>
    <ApiNotice
      v-if="disabled && !tabNotice"
      :id="noticeId"
      level="card"
    />
    <slot name="notice" />
    <slot name="info" />
    <slot />
    <div
      v-if="$slots.actions"
      class="d-flex flex-wrap gap-2"
    >
      <slot name="actions" />
    </div>
  </component>
</template>

<style scoped>
.settings-card {
  max-width: 40rem;
}
</style>
