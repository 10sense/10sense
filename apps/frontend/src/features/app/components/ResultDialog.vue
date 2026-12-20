<script setup lang="ts">
import { computed, useId } from 'vue'
import { useDefaults } from 'vuetify'
import { mdiAlert, mdiAlertCircle, mdiCheckCircle } from '@mdi/js'

/**
 * A modal that tells the result of a major operation: a large icon, the title
 * and the content, in a card bordered in the result's colour. `color` also
 * picks the icon. The default slot is the content (the message); the `action`
 * slot is the way on, by default a button that closes the dialog.
 *
 * Meant to be told once: Escape, a click beside it and the button close it.
 * The dialog is named by its title and announced when it opens.
 */
const props = defineProps<{
  color: 'success' | 'error' | 'warning'
  title: string
}>()
defineSlots<{
  /** The message. */
  default?(): unknown
  /** The buttons, centred under the message; defaults to a close button. */
  action?(props: { close: () => void }): unknown
}>()
const open = defineModel<boolean>({ required: true })

useDefaults()

const ICONS = { success: mdiCheckCircle, error: mdiAlertCircle, warning: mdiAlert } as const
const icon = computed(() => ICONS[props.color])

const titleId = `${useId()}-title`
const close = () => (open.value = false)
</script>

<template>
  <v-dialog
    v-model="open"
    :aria-labelledby="titleId"
  >
    <v-card :border="`thin ${color} opacity-100`">
      <v-card-item
        role="alert"
        class="text-center"
      >
        <v-icon
          :icon="icon"
          :color="color"
          size="48"
        />
        <v-card-title
          :id="titleId"
          tag="h2"
          class="text-wrap mt-5"
        >
          {{ title }}
        </v-card-title>
        <v-card-text
          v-if="$slots.default"
          class="text-center"
        >
          <slot />
        </v-card-text>
      </v-card-item>
      <v-card-actions class="justify-right">
        <slot
          name="action"
          :close="close"
        >
          <v-btn
            size="small"
            variant="plain"
            @click="close"
          >
            {{ $t('common.close') }}
          </v-btn>
        </slot>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
