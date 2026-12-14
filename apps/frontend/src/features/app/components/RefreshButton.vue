<script setup lang="ts">
import { BButton } from 'bootstrap-vue-next'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faRotate } from '@fortawesome/free-solid-svg-icons'

/** Reloads what the page shows. An icon only, which spins while loading. */
defineProps<{ loading?: boolean; disabled?: boolean }>()
const emit = defineEmits<{ click: [] }>()
</script>

<template>
  <BButton
    variant="outline-secondary"
    size="sm"
    :disabled="disabled || loading"
    :aria-label="$t('common.refresh')"
    :title="$t('common.refresh')"
    @click="emit('click')"
  >
    <FontAwesomeIcon
      :icon="faRotate"
      :spin="loading"
      aria-hidden="true"
    />
  </BButton>
</template>
