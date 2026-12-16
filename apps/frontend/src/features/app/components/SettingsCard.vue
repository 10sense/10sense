<script setup lang="ts">
import { computed, inject, useId } from 'vue'
import ApiNotice from './ApiNotice.vue'
import { tabNoticeKey } from './apiNotice'
import { mdiAlert } from '@mdi/js'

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
  /** A message above the content, e.g. a `v-alert`. */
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
    class="settings-card mb-4"
    :disabled="isDisabled"
    :aria-labelledby="isFieldset() ? undefined : `${id}-title`"
    :aria-describedby="describedBy"
  >
    <!-- The heading above the box, the content in it. -->
    <component
      :is="isFieldset() ? 'legend' : 'h2'"
      :id="`${id}-title`"
      class="text-title-medium mb-2"
      :class="{ 'd-sr-only': titleHidden }"
    >
      <span
        v-if="danger"
        class="text-error me-1"
        role="img"
        :aria-label="$t('settings.common.card.danger')"
        ><v-icon
          :icon="mdiAlert"
          aria-hidden="true"
      /></span>
      <slot name="title">{{ title }}</slot>
    </component>
    <p
      v-if="description"
      :id="`${id}-description`"
      class="text-body-small text-medium-emphasis mb-2"
    >
      {{ description }}
    </p>
    <div
      class="border rounded pa-4"
      :class="{ 'border-error border-opacity-100': danger }"
    >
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
        class="d-flex flex-wrap ga-2"
      >
        <slot name="actions" />
      </div>
    </div>
  </component>
</template>

<style scoped>
.settings-card {
  max-width: 40rem;
}

/* A fieldset draws no frame of its own: the box under the legend does. */
fieldset.settings-card {
  border: 0;
  padding: 0;
  min-width: 0;
}
</style>
