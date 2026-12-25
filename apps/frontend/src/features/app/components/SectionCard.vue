<script setup lang="ts">
import { computed, inject, useId } from 'vue'
import ApiNotice from './ApiNotice.vue'
import AdvancedFields, { type AdvancedFieldsProps } from './form/AdvancedFields.vue'
import { tabNoticeKey } from './apiNotice'
import { cardFrameKey } from './cardFrame'
import { mdiAlert } from '@mdi/js'

/**
 * One titled card of a page, a settings tab or a drawer: a box of form fields
 * or of read-only content under a heading. The frame around sets the
 * heading (`cardFrame`): large on a page, small in a drawer. A card of
 * a form's fields may go without a title, as the first of a drawer does.
 *
 * It has no width of its own: a tab puts its cards in a `v-form-column`, a
 * drawer sets the width of its content.
 *
 * A titled card is a fieldset. A disabled card always is: that disables every
 * control in it, the buttons included, as the form fields cannot be disabled
 * one by one. On a static tab (`TabPage no-api`) every card is disabled and
 * described by the tab's notice, so `disabled` is only for a single card
 * without an API.
 *
 * A card of only advanced fields is `collapsible`: its title, in the card,
 * opens and closes the description and the fields, given what a form's panel
 * binder returns (`useModelForm`'s `panel`, `useSettingsPanel`).
 */
const props = withDefaults(
  defineProps<
    AdvancedFieldsProps & {
      title?: string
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
  >(),
  { shown: true }
)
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
const frame = inject(cardFrameKey, 'page')
// A drawer over a tab is not part of the tab: its notice is not about the drawer's cards.
const tabNotice = frame === 'page' ? inject(tabNoticeKey, undefined) : undefined
const level = frame === 'page' ? 2 : 3
const heading = frame === 'page' ? 'text-title-large' : 'text-title-small'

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
  <component
    :is="title || isDisabled ? 'fieldset' : 'div'"
    v-if="shown"
    class="section-card"
    :disabled="isDisabled || undefined"
    :aria-labelledby="title ? `${id}-title` : undefined"
    :aria-describedby="describedBy"
  >
    <!-- The heading above the box, the content in it. -->
    <component
      :is="`h${level}`"
      v-if="title && !collapsible"
      :id="`${id}-title`"
      class="mt-0 mb-2"
      :class="[heading, { 'd-sr-only': titleHidden }]"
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
          :level="level"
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
  </component>
</template>

<style scoped>
/* CSS kept: no Vuetify utility resets a fieldset's own frame and minimum
   width. The box under the heading is the card's frame. */
fieldset {
  border: 0;
  padding: 0;
  min-width: 0;
}
</style>
