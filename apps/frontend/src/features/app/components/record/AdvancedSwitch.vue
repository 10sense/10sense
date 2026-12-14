<script setup lang="ts">
import CheckField from '../form/CheckField.vue'

/** Shows a form's advanced fields. */
defineProps<{ id: string }>()
const advanced = defineModel<boolean>({ required: true })
</script>

<template>
  <CheckField
    :id="id"
    v-model="advanced"
    :label="$t('services.common.advanced')"
    switch
  />
</template>
