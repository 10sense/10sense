<script setup lang="ts">
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'

/** "Show 10 domains": how many entries the rankings below it have. */
defineProps<{
  id: string
  /** What is counted, after the number. */
  unit: string
}>()
const model = defineModel<string>({ required: true })

const options = ['10', '25', '50', '75', '100'].map((value) => ({ value, label: value }))
</script>

<template>
  <div class="d-flex align-items-center gap-2 mb-3">
    <label :for="id">{{ $t('reporting.common.show') }}</label>
    <OptionSelect
      :id="id"
      v-model="model"
      :options="options"
      small
    />
    <span>{{ unit }}</span>
  </div>
</template>
