<script setup lang="ts">
import { ref, watch } from 'vue'
import FieldFrame from '@/features/app/components/form/FieldFrame.vue'

/**
 * How often an alias is fetched again, as upstream asks it: days and hours,
 * kept as days with a fraction (1 day and 8 hours is `1.3333…`). Both empty is
 * the type's default. What does not read as numbers goes as typed, for the
 * firewall to refuse.
 */
const props = defineProps<{
  id: string
  label: string
  name?: string
  help?: string
  error?: string
}>()
const model = defineModel<string>({ required: true })

const parts = (value: string) => {
  const freq = Number.parseFloat(value)
  if (value.trim() === '' || Number.isNaN(freq)) return { days: '', hours: '' }
  const days = Math.trunc(freq)
  return { days: String(days), hours: String(Number(((freq - days) * 24).toFixed(2))) }
}

const days = ref('')
const hours = ref('')
/** What the two fields last wrote, so that a change of the value from elsewhere shows. */
let written: string | null = null
watch(
  model,
  (value) => {
    if (value === written) return
    ;({ days: days.value, hours: hours.value } = parts(value))
  },
  { immediate: true }
)

function update(part: 'days' | 'hours', value: string) {
  ;(part === 'days' ? days : hours).value = value
  const [d, h] = [days.value.trim(), hours.value.trim()]
  const freq = (d === '' ? 0 : Number(d)) + (h === '' ? 0 : Number(h) / 24)
  written = Number.isNaN(freq) ? [d, h].filter(Boolean).join(' ') : freq === 0 ? '' : String(freq)
  model.value = written
}
</script>

<template>
  <FieldFrame
    :id="id"
    v-slot="{ describedBy }"
    :label="label"
    :name="name"
    :help="help"
    :error="error"
    :filled="model !== ''"
  >
    <div class="d-flex ga-3">
      <v-text-field
        :id="id"
        :model-value="days"
        inputmode="numeric"
        :suffix="$t('firewall.aliases.refresh.days')"
        :error="!!props.error"
        :aria-invalid="props.error ? 'true' : undefined"
        :aria-describedby="describedBy"
        hide-details
        @update:model-value="update('days', $event)"
      />
      <v-text-field
        :id="`${id}-hours`"
        :model-value="hours"
        inputmode="decimal"
        :suffix="$t('firewall.aliases.refresh.hours')"
        :aria-label="`${label}, ${$t('firewall.aliases.refresh.hours')}`"
        :error="!!props.error"
        :aria-invalid="props.error ? 'true' : undefined"
        :aria-describedby="describedBy"
        hide-details
        @update:model-value="update('hours', $event)"
      />
    </div>
  </FieldFrame>
</template>
