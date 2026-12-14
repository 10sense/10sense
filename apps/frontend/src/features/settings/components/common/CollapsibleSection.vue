<script setup lang="ts">
import { useId } from 'vue'
import { BCollapse } from 'bootstrap-vue-next'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faChevronDown, faChevronRight } from '@fortawesome/free-solid-svg-icons'

/** A section under a heading that opens and closes it, closed at first. */
defineProps<{ title: string }>()
defineSlots<{ default(): unknown }>()

const open = defineModel<boolean>('open', { default: false })
const id = useId()
</script>

<template>
  <section class="mb-2">
    <h3 class="fs-6 mb-0">
      <button
        type="button"
        class="btn btn-link p-0 py-1 fw-semibold text-body text-decoration-none d-inline-flex align-items-center gap-2"
        :aria-expanded="open"
        :aria-controls="id"
        @click="open = !open"
      >
        <FontAwesomeIcon
          :icon="open ? faChevronDown : faChevronRight"
          fixed-width
          aria-hidden="true"
        />
        {{ title }}
      </button>
    </h3>
    <BCollapse
      :id="id"
      v-model="open"
    >
      <slot />
    </BCollapse>
  </section>
</template>
