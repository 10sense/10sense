<script setup lang="ts">
import AdvancedSwitch from '@/features/app/components/record/AdvancedSwitch.vue'

/**
 * The Advanced switch of a settings form, in the row of the first card's
 * heading, at its end: it shows that card's advanced fields and the others'.
 * Put it in the form's default slot, before the cards. It takes no room of its
 * own (absolutely positioned), so the first heading stays at the top.
 */
defineProps<{ id: string }>()
const advanced = defineModel<boolean>({ required: true })
</script>

<template>
  <div class="position-relative h-0">
    <!-- No height of its own; the switch is pinned to the end of the heading row below. -->
    <div class="position-absolute top-0 right-0 mt-n2">
      <AdvancedSwitch
        :id="id"
        v-model="advanced"
      />
    </div>
  </div>
</template>
