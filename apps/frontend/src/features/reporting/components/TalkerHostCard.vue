<script setup lang="ts">
import { computed } from 'vue'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import FactItem from '@/features/app/components/facts/FactItem.vue'
import FactList from '@/features/app/components/facts/FactList.vue'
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
    <FactList>
      <FactItem :label="$t('reporting.traffic.top_talkers.columns.interface')"
        ><InterfaceBadge :name="host.interfaceName"
      /></FactItem>
      <FactItem :label="$t('reporting.traffic.top_talkers.columns.last_seen')"
        ><RelativeTime :time="host.lastSeen"
      /></FactItem>
    </FactList>
    <v-row
      :size="2"
      :gap="12"
      class="mt-3"
    >
      <v-col cols="1">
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
      <v-col cols="1">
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
