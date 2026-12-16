<script setup lang="ts">
import { computed } from 'vue'

/** A date, as yyyy-MM-dd: typed in or picked from a calendar. */
defineProps<{ id: string; min?: string; max?: string }>()
const model = defineModel<string>({ required: true })

const pad = (n: number) => String(n).padStart(2, '0')
/** yyyy-MM-dd of a local date. */
const iso = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
/** The local midnight of yyyy-MM-dd, not UTC's as `new Date(text)` would give. */
function parse(text: string) {
  const [year, month, day] = text.split('-').map(Number)
  return year && month && day ? new Date(year, month - 1, day) : null
}

const date = computed({
  get: () => parse(model.value),
  set: (value: Date | null) => {
    if (value) model.value = iso(value)
  },
})
</script>

<template>
  <div class="date-field">
    <v-date-input
      :id="id"
      v-model="date"
      :min="min"
      :max="max"
      input-format="yyyy-mm-dd"
      :display-format="(value: unknown) => iso(value as Date)"
      first-day-of-week="1"
      prepend-icon=""
      hide-details
    />
  </div>
</template>

<style scoped>
.date-field {
  width: 11rem;
}
</style>
