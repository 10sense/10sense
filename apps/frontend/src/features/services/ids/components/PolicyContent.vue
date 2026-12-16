<script setup lang="ts">
import { computed } from 'vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import type { Option } from '@shared/zod/common.dto'

/**
 * A policy's Rules: the rule metadata it matches, one list per property
 * (affected_product, classtype, ...), as upstream's policy dialog. The options
 * are `<property>.<value>`; the properties and values are the firewall's,
 * shown as it names them.
 */
const props = defineProps<{ options: Option[]; error?: string }>()
const model = defineModel<string[]>({ required: true })

const groups = computed(() => {
  const byProperty = new Map<string, Option[]>()
  for (const option of props.options) {
    const property = option.value.split('.', 1)[0] ?? ''
    byProperty.set(property, [...(byProperty.get(property) ?? []), option])
  }
  return [...byProperty.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([property, options]) => ({ property, options }))
})

function chosen(property: string) {
  return model.value.filter((value) => value.startsWith(`${property}.`))
}

function choose(property: string, values: string[]) {
  model.value = [...model.value.filter((value) => !value.startsWith(`${property}.`)), ...values]
}
</script>

<template>
  <section aria-labelledby="ids-policy-content-heading">
    <h3
      id="ids-policy-content-heading"
      class="text-body-large font-weight-semibold border-t pt-3 mt-2 mb-1"
    >
      {{ $t('services.intrusion_detection.policies.fields.content.label') }}
    </h3>
    <p class="text-body-small text-medium-emphasis">
      {{ $t('services.intrusion_detection.policies.fields.content.help') }}
    </p>
    <p
      v-if="error"
      class="text-body-small text-error"
      role="alert"
    >
      {{ error }}
    </p>
    <p
      v-if="groups.length === 0"
      class="text-body-small text-medium-emphasis"
    >
      {{ $t('services.intrusion_detection.policies.no_metadata') }}
    </p>
    <TagSelectField
      v-for="{ property, options: values } in groups"
      :id="`ids-policy-content-${property}`"
      :key="property"
      :label="property"
      :options="values"
      :model-value="chosen(property)"
      @update:model-value="choose(property, $event)"
    />
  </section>
</template>
