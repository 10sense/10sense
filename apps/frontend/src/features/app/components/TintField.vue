<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import { useDefaults } from 'vuetify'
import { mdiCheckCircle, mdiCircle, mdiCloseCircle, mdiCloseCircleOutline } from '@mdi/js'
import { shellTints, tintColors, type ShellTint } from '../shellTints'
import FieldFrame from './form/FieldFrame.vue'

/** The shell's tint: a dot for each, in rows of three, and last one with an X for none. */
defineProps<{ id: string; label: string; help?: string }>()
const tint = defineModel<ShellTint | null>({ required: true })

useDefaults()

const { t } = useTranslation()

// The one in use has another shape, not only another colour.
const rows = computed(() => {
  const dots = shellTints.map((value) => ({
    value,
    name: t(`settings.general.appearance.tints.${value}`),
    color: tintColors(value).full,
    icon: mdiCircle,
    chosen: mdiCheckCircle,
  }))
  const none = {
    value: null,
    name: t('settings.general.appearance.tints.none'),
    color: 'surface-variant',
    icon: mdiCloseCircleOutline,
    chosen: mdiCloseCircle,
  }
  return [dots.slice(0, 3), [...dots.slice(3), none]]
})
</script>

<template>
  <FieldFrame
    :id="id"
    :label="label"
    :help="help"
  >
    <template #default="{ describedBy }">
      <v-radio-group
        :id="id"
        v-model="tint"
        inline
        hide-details
        :name="id"
        :aria-labelledby="`${id}-label`"
        :aria-describedby="describedBy"
      >
        <div
          v-for="(row, i) in rows"
          :key="i"
          class="d-flex w-100"
        >
          <v-radio
            v-for="dot in row"
            :key="dot.name"
            :value="dot.value"
            :color="dot.color"
            :base-color="dot.color"
            :false-icon="dot.icon"
            :true-icon="dot.chosen"
            :aria-label="dot.name"
          >
            <!-- Vuetify pales the icon of a radio that is not chosen: here it is the colour. -->
            <template #input="{ inputNode, icon }">
              <v-icon
                class="opacity-100"
                :icon="icon"
              />
              <component :is="inputNode" />
            </template>
          </v-radio>
        </div>
      </v-radio-group>
    </template>
  </FieldFrame>
</template>
