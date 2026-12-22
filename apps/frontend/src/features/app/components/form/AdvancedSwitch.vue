<script setup lang="ts">
import CheckField from './CheckField.vue'

/**
 * The Advanced switch: shows a form's advanced fields.
 *
 * In a drawer it is a row of its own, the first in the first `FormCard`.
 * `pinned` is for a settings tab: there it goes in `SettingsForm`'s default
 * slot, before the cards, and sits in the row of the first card's heading, at
 * its end. It takes no room of its own (absolutely positioned), so the first
 * heading stays at the top.
 */
defineProps<{ id: string; pinned?: boolean }>()
const advanced = defineModel<boolean>({ required: true })
</script>

<template>
  <div
    v-if="pinned"
    class="position-relative h-0"
  >
    <!-- No height of its own; the switch is pinned to the end of the heading row below. -->
    <div class="position-absolute top-0 right-0 mt-n2">
      <CheckField
        :id="id"
        v-model="advanced"
        :label="$t('services.common.advanced')"
        switch
      />
    </div>
  </div>
  <CheckField
    v-else
    :id="id"
    v-model="advanced"
    :label="$t('services.common.advanced')"
    switch
  />
</template>
