<script setup lang="ts">
import { computed } from 'vue'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import InterfaceBadge from '@/features/app/components/interfaces/InterfaceBadge.vue'
import { useInterfaceColors } from '@/features/app/components/interfaces/interfaceColors'
import type { Talker } from '../stores/traffic'
import TrafficTile from './TrafficTile.vue'
import { mdiArrowDown, mdiArrowUp } from '@mdi/js'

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
  <section class="border rounded pa-4 mb-3">
    <h2 class="text-title-large font-weight-semibold text-break mb-1">
      <CopyableLabel>{{ host.address }}</CopyableLabel>
    </h2>
    <p
      v-if="host.hostname"
      class="text-break text-medium-emphasis mb-3"
    >
      <CopyableLabel>{{ host.hostname }}</CopyableLabel>
    </p>
    <p
      v-else
      class="text-disabled mb-3"
    >
      {{ $t('reporting.traffic.top_talkers.host.unresolved') }}
    </p>
    <v-row
      tag="dl"
      dense
      class="mb-3"
    >
      <v-col
        tag="div"
        cols="4"
      >
        <dt class="text-body-small font-weight-regular text-medium-emphasis">
          {{ $t('reporting.traffic.top_talkers.columns.interface') }}
        </dt>
        <dd class="mb-0"><InterfaceBadge :name="host.interfaceName" /></dd>
      </v-col>
      <v-col
        tag="div"
        cols="8"
      >
        <dt class="text-body-small font-weight-regular text-medium-emphasis">
          {{ $t('reporting.traffic.top_talkers.columns.last_seen') }}
        </dt>
        <dd class="mb-0"><RelativeTime :time="host.lastSeen" /></dd>
      </v-col>
    </v-row>
    <!-- Equal tiles, so that nothing moves when the numbers change. -->
    <v-row dense>
      <v-col cols="6">
        <TrafficTile
          :label="$t('reporting.traffic.top_talkers.host.in')"
          :icon="mdiArrowDown"
          :rate="host.in"
          :max="host.maxIn"
          :total="host.totalIn"
          :points="pointsIn"
          :color-slot="colorSlot"
        />
      </v-col>
      <v-col cols="6">
        <TrafficTile
          :label="$t('reporting.traffic.top_talkers.host.out')"
          :icon="mdiArrowUp"
          :rate="host.out"
          :max="host.maxOut"
          :total="host.totalOut"
          :points="pointsOut"
          :color-slot="colorSlot"
        />
      </v-col>
    </v-row>
  </section>
</template>
