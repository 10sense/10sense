<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useInterfacesAssignmentStore } from '../stores/assignment'
import AssignmentForm from './AssignmentForm.vue'

/**
 * Drawer of an interface's assignment and configuration; without `id`, assigns
 * the device in the route's `device` query, a new form for each device.
 */
defineProps<{ id?: string }>()

const store = useInterfacesAssignmentStore()

const route = useRoute()
const device = computed(() => {
  const query = route.query.device
  return typeof query === 'string' ? query : ''
})
// Before the form below mounts again for another device.
watch(device, (value) => (store.device = value), { immediate: true })
</script>

<template>
  <AssignmentForm
    :id="id"
    :key="id ?? `assign:${device}`"
  />
</template>
