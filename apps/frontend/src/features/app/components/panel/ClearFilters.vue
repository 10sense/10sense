<script setup lang="ts">
defineProps<{ disabled?: boolean }>()
const emit = defineEmits<{ clear: [] }>()
</script>

<template>
  <v-btn
    variant="text"
    size="small"
    class="px-0 mt-2"
    :disabled="disabled"
    @click="emit('clear')"
  >
    {{ $t('common.clear_filters') }}
  </v-btn>
</template>
