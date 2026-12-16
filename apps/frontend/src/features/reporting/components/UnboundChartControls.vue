<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import { mdiFormatSuperscript } from '@mdi/js'

/** The time span and scale of one chart, after its title. */
defineProps<{ id: string }>()
const span = defineModel<string>('span', { required: true })
const logarithmic = defineModel<boolean>('logarithmic', { required: true })

const { t } = useTranslation()
const spans = computed(() => [
  { value: '24', label: t('reporting.unbound.overview.spans.day') },
  { value: '12', label: t('reporting.unbound.overview.spans.half_day') },
  { value: '1', label: t('reporting.unbound.overview.spans.hour') },
])
</script>

<template>
  <label
    :for="id"
    class="d-sr-only"
    >{{ $t('reporting.common.time_span') }}</label
  >
  <OptionSelect
    :id="id"
    v-model="span"
    :options="spans"
    small
  />
  <v-btn
    class="ms-auto"
    variant="outlined"
    size="small"
    :pressed="logarithmic"
    :aria-label="$t('reporting.common.logarithmic')"
    :title="$t('reporting.common.logarithmic')"
    @click="logarithmic = !logarithmic"
  >
    <v-icon
      :icon="mdiFormatSuperscript"
      aria-hidden="true"
    />
  </v-btn>
</template>
