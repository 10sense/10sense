<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import Multiselect from '@/features/app/components/multiselect'
import type { Option } from '@shared/zod/common.dto'

/** Chooses zones (by number) to show the sessions of; none chosen shows all. */
const props = defineProps<{ id: string; options: Option[] }>()
const model = defineModel<string[]>({ required: true })

const { t } = useTranslation()
const current = computed(() => props.options.filter(({ value }) => model.value.includes(value)))
/** As wide as its placeholder or longest zone, as `OptionSelect`. */
const width = computed(() => {
  const texts = [
    t('services.captive_portal.sessions.all_zones'),
    ...props.options.map((o) => o.label),
  ]
  return `calc(${Math.max(...texts.map((text) => text.length))}ch + 3.5rem)`
})
</script>

<template>
  <!-- Escape closes the list, not the drawer around it. -->
  <div
    class="select-sm small"
    :style="{ minWidth: width }"
    @keydown.esc.stop
  >
    <Multiselect
      :id="id"
      :model-value="current"
      :options="options"
      track-by="value"
      :custom-label="(option: Option) => option.label"
      multiple
      :close-on-select="false"
      :show-labels="false"
      :max-height="240"
      :placeholder="$t('services.captive_portal.sessions.all_zones')"
      @update:model-value="model = ($event as Option[]).map(({ value }) => value)"
    >
      <template #noResult>{{ $t('app.multiselect.no_matches') }}</template>
      <template #noOptions>{{ $t('app.multiselect.no_options') }}</template>
    </Multiselect>
  </div>
</template>

<style scoped lang="scss" src="@/features/app/components/multiselect/field.scss"></style>
