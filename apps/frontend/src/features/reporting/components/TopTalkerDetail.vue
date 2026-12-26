<script setup lang="ts">
import { computed } from 'vue'
import RecordDrawer from '@/features/app/components/record/RecordDrawer.vue'
import { useNetworkInterfaceColors } from '@/features/app/components/interfaces/useNetworkInterfaceColors'
import { reportingPaths } from '../paths'
import { useTrafficStore } from '../stores/traffic'
import TalkerTraffic from './TalkerTraffic.vue'

const props = defineProps<{ id: string }>()
const store = useTrafficStore()
// The drawer is beside the list, not in it, so it does not get the list's colours.
useNetworkInterfaceColors(() => store.interfaces.map(({ name }) => name))

const host = computed(() => store.talkers.find(({ id }) => id === props.id))
</script>

<template>
  <!-- No title: the card in it begins with the address. -->
  <RecordDrawer
    title=""
    :close-to="reportingPaths.trafficTopTalkers"
    :record="host"
    :loaded="store.hostsLoaded"
    :failed="!!store.hostsError"
    :denied="store.hostsDenied"
    :gone-text="$t('reporting.traffic.top_talkers.gone')"
  >
    <template #default="{ record: host }">
      <TalkerTraffic
        :key="host.id"
        :host="host"
      />
    </template>
  </RecordDrawer>
</template>
