<script setup lang="ts">
import { computed } from 'vue'
import { mdiCircle, mdiCircleOutline } from '@mdi/js'
import TextField from './TextField.vue'

/**
 * A colour as OPNsense stores it: six hex digits without `#` (e.g. a firewall
 * category's). Typed, or picked with the swatch button before the input, which
 * shows the colour.
 */
defineProps<{
  id: string
  label: string
  name?: string
  required?: boolean
  valid?: boolean
  help?: string
  error?: string
  placeholder?: string
}>()
const model = defineModel<string>({ required: true })

const HEX = /^[0-9a-f]{6}$/i

/** The picker's value, `#RRGGBB`; none while the text is not a colour. */
const picked = computed({
  get: () => (HEX.test(model.value) ? `#${model.value}` : undefined),
  set: (hex: string | undefined) => {
    if (hex) model.value = hex.replace('#', '').slice(0, 6)
  },
})
</script>

<template>
  <TextField
    v-model="model"
    :id="id"
    :label="label"
    :name="name"
    :required="required"
    :valid="valid"
    :help="help"
    :error="error"
    :placeholder="placeholder"
  >
    <template #prepend>
      <v-menu :close-on-content-click="false">
        <template #activator="{ props: activator }">
          <v-icon-button
            v-bind="activator"
            :icon="picked ? mdiCircle : mdiCircleOutline"
            :color="picked"
            :aria-label="$t('app.color.pick')"
          />
        </template>
        <v-color-picker
          v-model="picked"
          :modes="['hex']"
        />
      </v-menu>
    </template>
  </TextField>
</template>
