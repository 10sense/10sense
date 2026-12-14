<script setup lang="ts">
import { computed } from 'vue'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import { useNetworkInterfaceColors } from '@/features/app/components/interfaces/useNetworkInterfaceColors'
import DrawerFooter from '@/features/settings/components/common/DrawerFooter.vue'
import StateNotice from '@/features/settings/components/common/StateNotice.vue'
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
  <DetailDrawer
    :loading="!host && !store.hostsLoaded && !store.hostsError"
    title=""
    :close-to="reportingPaths.trafficTopTalkers"
  >
    <TalkerTraffic
      v-if="host"
      :key="host.id"
      :host="host"
    />
    <StateNotice
      v-else-if="store.hostsLoaded"
      state="empty"
      :message="$t('reporting.traffic.top_talkers.gone')"
    />
    <template #footer="{ close }"><DrawerFooter @close="close" /></template>
  </DetailDrawer>
</template>
