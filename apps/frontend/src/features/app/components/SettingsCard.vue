<script setup lang="ts">
import { computed, inject, useId } from 'vue'
import ApiNotice from './ApiNotice.vue'
import AdvancedFields, { type AdvancedFieldsProps } from './form/AdvancedFields.vue'
import { tabNoticeKey } from './apiNotice'
import { mdiAlert } from '@mdi/js'

/**
 * One card of a settings tab or drawer. With fields (the default slot) it is a
 * fieldset, otherwise a section with a heading.
 *
 * It has no width of its own: a tab puts its cards in a `v-form-column`, a
 * drawer sets the width of its content.
 *
 * A disabled card is always a fieldset: that disables every control in it, the
 * buttons included, as the form fields cannot be disabled one by one. On a
 * static tab (`TabPage no-api`) every card is disabled and described by the
 * tab's notice, so `disabled` is only for a single card without an API.
 *
 * A card of only advanced fields is `collapsible`: its title, in the card,
 * opens and closes the description and the fields.
 */
const props = defineProps<
  Pick<AdvancedFieldsProps, 'attention' | 'customized'> & {
    title: string
    collapsible?: boolean
    /** Names the card for screen readers only, where the page around it says enough. */
    titleHidden?: boolean
    /** A sentence under the title. */
    description?: string
    /** The firewall has no API for this card: disables it and says so. */
    disabled?: boolean
    /** Holds destructive actions. Give those `color="error"` and `variant="outlined"`. */
    danger?: boolean
  }
>()
defineSlots<{
  /** The card's form fields. */
  default?(): unknown
  /** The heading's content with markup; `title` stays its plain text. */
  title?(): unknown
  /** A message above the content, e.g. a `v-alert`. */
  notice?(): unknown
  /** Read-only content, e.g. an `InfoList`. */
  info?(): unknown
  /** Buttons, e.g. `variant="outlined"`. */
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
</script>

<template>
  <fieldset
    class="settings-card"
    :disabled="isDisabled"
    :aria-labelledby="`${id}-title`"
    :aria-describedby="describedBy"
  >
    <!-- The heading above the box, the content in it. -->
    <h2
      v-if="!collapsible"
      :id="`${id}-title`"
      class="text-title-large mt-0 mb-2"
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
    </h2>
    <p
      v-if="description && !collapsible"
      :id="`${id}-description`"
      class="text-body-small text-medium-emphasis mb-2"
    >
      {{ description }}
    </p>
    <v-card :class="{ 'border-error border-opacity-100': danger }">
      <v-card-item v-if="collapsible">
        <AdvancedFields
          card
          :level="2"
          :title="title"
          :title-id="`${id}-title`"
          :attention="attention"
          :customized="customized"
        >
          <p
            v-if="description"
            :id="`${id}-description`"
            class="text-body-small text-medium-emphasis mb-2"
          >
            {{ description }}
          </p>
          <slot />
        </AdvancedFields>
      </v-card-item>
      <v-card-item v-else>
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
      </v-card-item>
    </v-card>
  </fieldset>
</template>

<style scoped>
/* A fieldset draws no frame of its own: the box under the legend does. */
fieldset {
  border: 0;
  padding: 0;
  min-width: 0;
}
</style>
