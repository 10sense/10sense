<script setup lang="ts">
import { computed, shallowRef, useId, watch } from 'vue'
import { useDefaults } from 'vuetify'
import { mdiChevronDown, mdiChevronRight } from '@mdi/js'

export interface AdvancedFieldsProps {
  /** Whether it has a field to show; without one it is not there. */
  shown?: boolean
  /**
   * A field in it has to be corrected or filled in: it opens, and can't be
   * closed until that is done, as the field would keep Save disabled out of sight.
   */
  attention?: boolean
  /** How many of its fields differ from their defaults: told while it is closed. */
  customized?: number
}

/**
 * The advanced fields of a card, together under a heading that opens and
 * closes them; closed at first. In a card with other fields it is usually the
 * last thing, titled "Advanced". A card of only advanced fields is a `collapsible`
 * `SectionCard`, which draws its title with it (`card`).
 *
 * The fields are rendered from the start (`eager`), as those of `DrawerTabs`:
 * the form has all its fields, and what was typed stays.
 */
const {
  shown = true,
  attention = false,
  customized = 0,
  title,
  card = false,
  level = 3,
} = defineProps<
  AdvancedFieldsProps & {
    /** "Advanced" by default. */
    title?: string
    /** It is all there is in its card: no line above it, and the title is the card's. */
    card?: boolean
    /** Of the heading. */
    level?: 2 | 3
    /** The id of the title's text, to label the card with. */
    titleId?: string
  }
>()
defineSlots<{ default(): unknown }>()

// The panels' appearance (`plugins/vuetify.ts`).
useDefaults()

const id = useId()
/** The open panel's value, as `v-expansion-panels` has it. */
const open = shallowRef<'fields'>()
// It stays open once the field is corrected: the user is still in it.
watch(
  () => attention,
  (needed) => {
    if (needed) open.value = 'fields'
  },
  { immediate: true }
)

/**
 * Whether the title has the keyboard's focus. Vuetify tints the title on hover and on
 * keyboard focus with one prop (`hover`): only the focus tint is wanted, as the title
 * has no other focus mark.
 */
const keyboardFocus = shallowRef(false)
function onFocus(event: FocusEvent) {
  keyboardFocus.value = (event.target as HTMLElement).matches(':focus-visible')
}

const titleClass = computed(() => {
  if (!card) return 'text-body-large font-weight-semibold'
  return level === 2 ? 'text-title-large' : 'text-title-small'
})
</script>

<template>
  <!-- The margin takes back the padding of Vuetify's title and text: both line up with the card's fields. -->
  <v-expansion-panels
    v-if="shown"
    v-model="open"
    class="mx-n6 w-auto"
    :class="{ 'border-t mt-2': !card }"
  >
    <v-expansion-panel value="fields">
      <component
        :is="`h${level}`"
        class="my-0"
      >
        <!-- The chevron is in front of the title, where Vuetify's own can't be. -->
        <v-expansion-panel-title
          hide-actions
          :hover="keyboardFocus"
          :readonly="attention"
          @focus="onFocus"
          @blur="keyboardFocus = false"
          :aria-controls="id"
          :aria-disabled="attention || undefined"
        >
          <v-icon
            :icon="open ? mdiChevronDown : mdiChevronRight"
            class="me-2"
            aria-hidden="true"
          />
          <span class="d-flex flex-grow-1 flex-wrap align-center ga-2">
            <span
              :id="titleId"
              :class="titleClass"
              >{{ title ?? $t('app.form.advanced') }}</span
            >
            <v-status-chip v-if="!open && customized > 0">{{
              $t('app.form.customized', { count: customized })
            }}</v-status-chip>
          </span>
        </v-expansion-panel-title>
      </component>
      <v-expansion-panel-text>
        <div :id="id">
          <slot />
        </div>
      </v-expansion-panel-text>
    </v-expansion-panel>
  </v-expansion-panels>
</template>
