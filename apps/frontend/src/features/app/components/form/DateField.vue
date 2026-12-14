<script setup lang="ts">
import { VueDatePicker } from '@vuepic/vue-datepicker'
import '@vuepic/vue-datepicker/dist/main.css'

/** A date, as yyyy-MM-dd: typed in or picked from a calendar. */
defineProps<{ id: string; min?: string; max?: string }>()
const model = defineModel<string>({ required: true })
</script>

<template>
  <div class="date-field">
    <VueDatePicker
      v-model="model"
      model-type="yyyy-MM-dd"
      :formats="{ input: 'yyyy-MM-dd' }"
      :time-config="{ enableTimePicker: false }"
      :input-attrs="{ id, clearable: false }"
      :min-date="min"
      :max-date="max"
      :aria-labels="{ input: undefined }"
      :week-start="1"
      prevent-min-max-navigation
      text-input
      auto-apply
    />
  </div>
</template>

<style scoped>
.date-field {
  width: 10.5rem;
}
/* The app's colours and the size of the other filters, in both themes. */
.date-field :deep([class*='dp--theme-']) {
  --dp-font-family: var(--bs-body-font-family);
  --dp-font-size: 0.875rem;
  --dp-border-radius: var(--bs-border-radius-sm);
  --dp-cell-border-radius: var(--bs-border-radius-sm);
  --dp-cell-size: 32px;
  --dp-input-padding: 4px 8px;
  --dp-background-color: var(--bs-body-bg);
  --dp-text-color: var(--bs-body-color);
  --dp-hover-color: var(--bs-secondary-bg);
  --dp-hover-text-color: var(--bs-body-color);
  --dp-hover-icon-color: var(--bs-body-color);
  --dp-icon-color: var(--bs-secondary-color);
  --dp-secondary-color: var(--bs-secondary-color);
  --dp-disabled-color: var(--bs-tertiary-bg);
  --dp-disabled-color-text: var(--bs-secondary-color);
  --dp-primary-color: var(--bs-primary);
  --dp-border-color: var(--bs-border-color);
  --dp-menu-border-color: var(--bs-border-color);
  --dp-border-color-hover: var(--bs-border-color);
  --dp-border-color-focus: var(--bs-primary);
  --dp-scroll-bar-background: var(--bs-body-bg);
  --dp-scroll-bar-color: var(--bs-secondary-bg);
}
</style>
