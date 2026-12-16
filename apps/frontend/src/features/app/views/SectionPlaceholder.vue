<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { sectionForPath, sectionKey } from '../sections'

const route = useRoute()
const section = computed(() => sectionForPath(route.path))
</script>

<template>
  <div class="py-5 text-center text-medium-emphasis">
    <h1
      v-if="section"
      class="text-headline-medium"
    >
      {{ $t(sectionKey(section.id, 'label')) }}
    </h1>
    <p>{{ $t('app.placeholder.unavailable') }}</p>
  </div>
</template>
