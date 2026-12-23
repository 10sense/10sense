<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import { useDefaults } from 'vuetify'
import { mdiCheckCircle, mdiCircle, mdiCloseCircle, mdiCloseCircleOutline } from '@mdi/js'
import FieldFrame from '@/features/app/components/form/FieldFrame.vue'
import { shellTints, tintColors, type ShellTint } from '@/features/app/shellTints'

/** The shell's tint: a dot for each, and one with an X for none. */
defineProps<{ id: string; label: string; help?: string }>()
const tint = defineModel<ShellTint | null>({ required: true })

useDefaults()

const { t } = useTranslation()

// The one in use has another shape, not only another colour.
const choices = computed(() => [
  {
    value: null,
    name: t('settings.general.appearance.tints.none'),
    color: 'surface-variant',
    icon: mdiCloseCircleOutline,
    chosen: mdiCloseCircle,
  },
  ...shellTints.map((value) => ({
    value,
    name: t(`settings.general.appearance.tints.${value}`),
    color: tintColors(value).full,
    icon: mdiCircle,
    chosen: mdiCheckCircle,
  })),
])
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
        <v-tooltip
          v-for="choice in choices"
          :key="choice.name"
          :text="choice.name"
          location="bottom"
        >
          <template #activator="{ props: activator }">
            <v-radio
              v-bind="activator"
              :value="choice.value"
              :color="choice.color"
              :base-color="choice.color"
              :false-icon="choice.icon"
              :true-icon="choice.chosen"
              :aria-label="choice.name"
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
          </template>
        </v-tooltip>
      </v-radio-group>
    </template>
  </FieldFrame>
</template>
