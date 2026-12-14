<script setup lang="ts">
import { computed } from 'vue'
import { faArrowDown, faArrowUp } from '@fortawesome/free-solid-svg-icons'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import InterfaceBadge from '@/features/app/components/interfaces/InterfaceBadge.vue'
import { useInterfaceColors } from '@/features/app/components/interfaces/interfaceColors'
import type { Talker } from '../stores/traffic'
import TrafficTile from './TrafficTile.vue'

/** A host and its traffic. */
const props = defineProps<{
  host: Talker
  /** Its rates so far, oldest first. */
  samples: { time: number; in: number; out: number }[]
}>()

const pointsIn = computed(() => props.samples.map((one) => ({ time: one.time, value: one.in })))
const pointsOut = computed(() => props.samples.map((one) => ({ time: one.time, value: one.out })))
/** The lines have the interface's colour, as on the traffic graphs. */
const colors = useInterfaceColors()
const colorSlot = computed(() => colors.value.get(props.host.interfaceName) ?? 1)
</script>

<template>
  <section class="card card-body mb-3">
    <h2 class="fs-5 fw-semibold text-break mb-1">
      <CopyableLabel>{{ host.address }}</CopyableLabel>
    </h2>
    <p
      v-if="host.hostname"
      class="text-break text-body-secondary mb-3"
    >
      <CopyableLabel>{{ host.hostname }}</CopyableLabel>
    </p>
    <p
      v-else
      class="text-body-tertiary mb-3"
    >
      {{ $t('reporting.traffic.top_talkers.host.unresolved') }}
    </p>
    <dl class="facts mb-3">
      <div>
        <dt class="small fw-normal text-body-secondary">
          {{ $t('reporting.traffic.top_talkers.columns.interface') }}
        </dt>
        <dd class="mb-0"><InterfaceBadge :name="host.interfaceName" /></dd>
      </div>
      <div>
        <dt class="small fw-normal text-body-secondary">
          {{ $t('reporting.traffic.top_talkers.columns.last_seen') }}
        </dt>
        <dd class="mb-0"><RelativeTime :time="host.lastSeen" /></dd>
      </div>
    </dl>
    <div class="tiles">
      <TrafficTile
        :label="$t('reporting.traffic.top_talkers.host.in')"
        :icon="faArrowDown"
        :rate="host.in"
        :max="host.maxIn"
        :total="host.totalIn"
        :points="pointsIn"
        :color-slot="colorSlot"
      />
      <TrafficTile
        :label="$t('reporting.traffic.top_talkers.host.out')"
        :icon="faArrowUp"
        :rate="host.out"
        :max="host.maxOut"
        :total="host.totalOut"
        :points="pointsOut"
        :color-slot="colorSlot"
      />
    </div>
  </section>
</template>

<style scoped>
.facts {
  display: grid;
  grid-template-columns: 1fr 2fr;
  gap: 0.75rem 1rem;
}
/* Equal tiles, so that nothing moves when the numbers change. */
.tiles {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
  font-variant-numeric: tabular-nums;
}
</style>
