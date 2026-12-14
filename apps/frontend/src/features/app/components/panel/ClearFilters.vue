<script setup lang="ts">
import { BButton } from 'bootstrap-vue-next'

defineProps<{ disabled?: boolean }>()
const emit = defineEmits<{ clear: [] }>()
</script>

<template>
  <BButton
    variant="link"
    size="sm"
    class="px-0 mt-2"
    :disabled="disabled"
    @click="emit('clear')"
  >
    {{ $t('common.clear_filters') }}
  </BButton>
</template>
