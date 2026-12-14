<script setup lang="ts">
import { useTalkerHistory } from '../composables/useTalkerHistory'
import type { Talker } from '../stores/traffic'
import TalkerConnectionsCard from './TalkerConnectionsCard.vue'
import TalkerHostCard from './TalkerHostCard.vue'

/** A host and its traffic since this was opened. Give it the host's id as its key. */
const props = defineProps<{ host: Talker }>()

const { samples, peers } = useTalkerHistory(() => props.host)
</script>

<template>
  <TalkerHostCard
    :host="host"
    :samples="samples"
  />
  <TalkerConnectionsCard :peers="peers" />
</template>
