<script setup lang="ts">
import { computed } from 'vue'
import { settingsPaths } from '@/features/settings/paths'
import WidgetFrame from '../components/WidgetFrame.vue'
import { useWidgetPoll } from '../composables/useWidgetPoll'
import type { WidgetProps } from './tile'
import { loadThermalSensors } from './data'
import { readOption } from './options'
import { thermalSensorsOptions } from './schemas'

/**
 * ThermalSensors.js: a bar per sensor, of 100 °C: amber from 70 °C, red from
 * 80 °C. Without sensors, where to make them available.
 */
const props = defineProps<WidgetProps>()

const { data, error } = useWidgetPoll(loadThermalSensors)

const sensors = computed(() => {
  const all = data.value ?? []
  const choices = all.map(({ device, label }) => ({ value: device, label }))
  const shown = readOption(thermalSensorsOptions.sensors, props.config.sensors, choices)
  const keep = new Set(Array.isArray(shown) ? shown : [])
  return all
    .filter((sensor) => keep.has(sensor.device))
    .map((sensor) => ({
      ...sensor,
      color: sensor.celsius >= 80 ? 'error' : sensor.celsius >= 70 ? 'warning' : 'success',
    }))
})
</script>

<template>
  <WidgetFrame
    :error="error"
    :loaded="data !== null"
  >
    <p
      v-if="data?.length === 0"
      class="mb-0"
    >
      <RouterLink :to="settingsPaths.hardwarePerformance">
        {{ $t('dashboard.thermal_sensors.unconfigured') }}
      </RouterLink>
    </p>
    <template v-else>
      <p class="text-body-small text-medium-emphasis mb-2">
        {{ $t('dashboard.thermal_sensors.help') }}
      </p>
      <div
        v-for="sensor in sensors"
        :key="sensor.device"
        class="d-flex align-center ga-2 mb-1"
      >
        <span class="text-body-small text-no-wrap">{{ sensor.label }}</span>
        <v-progress-linear
          :model-value="sensor.celsius"
          :color="sensor.color"
          height="16"
          rounded
          :aria-label="sensor.label"
        >
          <span class="text-body-small">
            {{ $t('dashboard.thermal_sensors.reading', { celsius: sensor.celsius }) }}
          </span>
        </v-progress-linear>
      </div>
    </template>
  </WidgetFrame>
</template>
