<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import type { Option } from '@shared/zod/common.dto'

/** Chooses zones (by number) to show the sessions of; none chosen shows all. */
const props = defineProps<{ id: string; options: Option[] }>()
const model = defineModel<string[]>({ required: true })

const { t } = useTranslation()
/** As wide as its placeholder or longest zone, as `OptionSelect`. */
const width = computed(() => {
  const texts = [
    t('services.captive_portal.sessions.all_zones'),
    ...props.options.map((o) => o.label),
  ]
  return `calc(${Math.max(...texts.map((text) => text.length))}ch + 5rem)`
})
</script>

<template>
  <!-- Escape closes the list, not the drawer around it. -->
  <div
    :style="{ minWidth: width }"
    @keydown.esc.stop
  >
    <v-autocomplete
      :id="id"
      v-model="model"
      :items="options"
      item-title="label"
      item-value="value"
      :placeholder="$t('services.captive_portal.sessions.all_zones')"
      :no-data-text="$t('app.multiselect.no_matches')"
      multiple
      chips
      hide-details
    >
      <template #chip="{ props: chipProps, internalItem: item }">
        <v-chip
          v-bind="chipProps"
          :close-label="$t('app.multiselect.remove', { value: item.title })"
          closable
        />
      </template>
    </v-autocomplete>
  </div>
</template>
