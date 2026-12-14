<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import { BButton } from 'bootstrap-vue-next'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faPlus } from '@fortawesome/free-solid-svg-icons'

/** The "Add …" button of a list: always below it and its pager, also while it is empty. */
defineProps<{ to: RouteLocationRaw }>()
defineSlots<{ default(): unknown }>()
</script>

<template>
  <BButton
    :to="to"
    variant="primary"
  >
    <FontAwesomeIcon
      :icon="faPlus"
      class="me-2"
      aria-hidden="true"
    />
    <slot />
  </BButton>
</template>
