<script setup lang="ts">
import { useId } from 'vue'
import { useDefaults } from 'vuetify'
import { mdiClose } from '@mdi/js'

/**
 * A modal dialog: a titled card over the page, its look in the `AppDialog`
 * defaults. The dialog is named by its title; other attributes
 * (`aria-describedby`, …) go on the dialog element.
 *
 * Escape, a click beside it and the close button close it, unless it is
 * `locked`. The focus moves into it on open (to `initialFocus` when given),
 * stays in it, and goes back on close to what had it before, when that is
 * still there and focusable.
 */
const props = defineProps<{
  title: string
  /** Cannot be closed by the user: no close button, no Escape, no click beside it. */
  locked?: boolean
  /** Room for a form or a long text. */
  wide?: boolean
  /** Selector of the element that takes the focus on open; else the dialog itself. */
  initialFocus?: string
}>()
defineSlots<{
  /** The trigger, rendered in place; bind `props` to it with `v-bind`. */
  activator?(slot: { isActive: boolean; props: Record<string, unknown> }): unknown
  default(): unknown
  /** Stays in place under the title while the content scrolls, e.g. a search field. */
  toolbar?(): unknown
  /** The buttons; `cancel` closes the dialog. */
  footer?(props: { cancel: () => void }): unknown
}>()
const open = defineModel<boolean>({ required: true })

useDefaults()

const id = useId()
const titleId = `${id}-title`

/** Before VDialog's own focus, which leaves the focus where it is when it is in the dialog. */
function focusInitial() {
  if (!props.initialFocus) return
  document
    .querySelector<HTMLElement>(`#${titleId}`)
    ?.closest('.v-overlay__content')
    ?.querySelector<HTMLElement>(props.initialFocus)
    ?.focus()
}

const cancel = () => (open.value = false)
</script>

<template>
  <v-dialog
    v-model="open"
    :aria-labelledby="titleId"
    :persistent="locked"
    :max-width="wide ? 800 : undefined"
    @after-enter="focusInitial"
  >
    <template
      v-if="$slots.activator"
      #activator="slot"
    >
      <slot
        name="activator"
        v-bind="slot"
      />
    </template>
    <v-card>
      <v-card-item>
        <v-card-title
          :id="titleId"
          tag="h2"
        >
          {{ title }}
        </v-card-title>
        <template
          v-if="!locked"
          #append
        >
          <v-btn
            :icon="mdiClose"
            :aria-label="$t('common.close')"
            variant="text"
            size="small"
            @click="cancel"
          />
        </template>
      </v-card-item>
      <v-card-text
        v-if="$slots.toolbar"
        class="flex-0-0 py-2"
      >
        <slot name="toolbar" />
      </v-card-text>
      <v-card-text :class="{ 'pt-0': $slots.toolbar }">
        <slot />
      </v-card-text>
      <v-card-actions
        v-if="$slots.footer"
        class="justify-end"
      >
        <slot
          name="footer"
          :cancel="cancel"
        />
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
