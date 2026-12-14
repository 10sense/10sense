<script setup lang="ts">
import { computed } from 'vue'
import { memoryText } from './formatMemory'

/** A number of the memory statistics, or a dash with a text for screen readers when it is unknown. */
const props = defineProps<{ value: number | undefined; bytes?: boolean }>()

const text = computed(() => memoryText(props.value, props.bytes ? 'bytes' : 'count'))
</script>

<template>
  <template v-if="value !== undefined">{{ text }}</template>
  <template v-else>
    <span aria-hidden="true">–</span>
    <span class="visually-hidden">{{ $t('settings.activity.statistics.missing') }}</span>
  </template>
</template>
