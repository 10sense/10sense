<script setup lang="ts">
import AdvancedFields, {
  type AdvancedFieldsProps,
} from '@/features/app/components/form/AdvancedFields.vue'

/**
 * A card of a form's fields, under a heading but for the first. A card of only
 * advanced fields is `collapsible`: its title, in the card, opens and closes
 * it, given what `useModelForm`'s `panel` binder returns.
 */
const { shown = true } = defineProps<
  AdvancedFieldsProps & { title?: string; collapsible?: boolean }
>()
defineSlots<{ default(): unknown }>()
</script>

<template>
  <div
    v-if="shown"
    class="form-card"
  >
    <h3
      v-if="title && !collapsible"
      class="text-title-small mb-2"
    >
      {{ title }}
    </h3>
    <v-card>
      <v-card-item>
        <AdvancedFields
          v-if="collapsible"
          card
          :title="title"
          :attention="attention"
          :customized="customized"
        >
          <slot />
        </AdvancedFields>
        <slot v-else />
      </v-card-item>
    </v-card>
  </div>
</template>
