<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import { BButton } from 'bootstrap-vue-next'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faSuperscript } from '@fortawesome/free-solid-svg-icons'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'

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
    class="visually-hidden"
    >{{ $t('reporting.common.time_span') }}</label
  >
  <OptionSelect
    :id="id"
    v-model="span"
    :options="spans"
    small
  />
  <BButton
    class="ms-auto"
    variant="outline-secondary"
    size="sm"
    :pressed="logarithmic"
    :aria-label="$t('reporting.common.logarithmic')"
    :title="$t('reporting.common.logarithmic')"
    @click="logarithmic = !logarithmic"
  >
    <FontAwesomeIcon
      :icon="faSuperscript"
      aria-hidden="true"
    />
  </BButton>
</template>
