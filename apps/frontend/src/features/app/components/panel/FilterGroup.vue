<script setup lang="ts">
import { ref, useId } from 'vue'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faChevronDown, faChevronUp } from '@fortawesome/free-solid-svg-icons'
import { BButton } from 'bootstrap-vue-next'

/** Titled group of filter controls, optionally collapsible. */
const props = defineProps<{ title: string; collapsible?: boolean }>()
const open = ref(true)
const bodyId = useId()
</script>

<template>
  <section class="filter-group py-2 border-bottom">
    <h2 class="filter-title">
      <BButton
        v-if="props.collapsible"
        variant="link"
        class="p-0 w-100 d-flex justify-content-between align-items-center text-reset text-decoration-none"
        :aria-expanded="open"
        :aria-controls="bodyId"
        @click="open = !open"
      >
        {{ title }}
        <FontAwesomeIcon
          :icon="open ? faChevronUp : faChevronDown"
          aria-hidden="true"
        />
      </BButton>
      <template v-else>{{ title }}</template>
    </h2>
    <div
      v-show="open"
      :id="bodyId"
      class="pt-1"
    >
      <slot />
    </div>
  </section>
</template>

<style scoped>
.filter-title {
  font-size: 0.8125rem;
  font-weight: 600;
  margin: 0;
}
</style>
