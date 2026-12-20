<script setup lang="ts">
import { computed } from 'vue'
import { firewallPaths } from '../../paths'
import { useFieldColumns } from '../columns'
import ShaperList from '../components/ShaperList.vue'
import { useShaperStore } from '../stores/shaper'

/** Upstream's Shaper › Queues: by number, in upstream's columns (dialogQueue.xml). */
const { queues } = useShaperStore()
const column = useFieldColumns('queues')
const columns = computed(() => [
  column('pipe'),
  column('weight'),
  column('mask', { hidden: true }),
  column('buckets', { hidden: true }),
  column('codel_enable', { hidden: true, flag: true }),
  column('codel_target', { hidden: true }),
  column('codel_interval', { hidden: true }),
  column('codel_ecn_enable', { hidden: true, flag: true }),
  column('pie_enable', { hidden: true, flag: true }),
])
</script>

<template>
  <ShaperList
    kind="queues"
    :records="queues"
    :columns="columns"
    :list-path="firewallPaths.shaperQueues"
    number-key="number"
  />
</template>
