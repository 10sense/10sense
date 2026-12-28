<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import LoadErrorNotice from '@/features/app/components/LoadErrorNotice.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import { useIdsRulesetsStore } from '../stores/rulesets'

/**
 * The values some rulesets need to download, such as a provider's access
 * token, as upstream's Download tab: one field per property, named as the
 * firewall names it. Shown only when there are any, or when they did not load.
 */
const store = useIdsRulesetsStore()
onMounted(() => void store.properties.load())

const values = ref<Record<string, string>>({})
watch(
  () => store.properties.data,
  (data) => (values.value = { ...(data ?? {}) }),
  { immediate: true }
)
const names = computed(() => Object.keys(store.properties.data ?? {}).sort())
const changed = computed(() =>
  names.value.some((name) => values.value[name] !== store.properties.data?.[name])
)
</script>

<template>
  <section
    v-if="store.properties.error || names.length > 0"
    class="border rounded pa-4 mt-3"
    aria-labelledby="ids-ruleset-properties-heading"
  >
    <h2
      id="ids-ruleset-properties-heading"
      class="text-body-large font-weight-semibold mb-1"
    >
      {{ $t('services.intrusion_detection.rulesets.properties.title') }}
    </h2>
    <p class="text-body-small text-medium-emphasis">
      {{ $t('services.intrusion_detection.rulesets.properties.description') }}
    </p>
    <LoadErrorNotice :error="store.properties.error">
      <v-form-column
        tag="form"
        novalidate
        @submit.prevent="store.saveProperties.run({ ...values })"
      >
        <TextField
          v-for="name in names"
          :id="`ids-ruleset-property-${name.replace(/[^A-Za-z0-9_-]/g, '-')}`"
          :key="name"
          v-model="values[name]!"
          :label="name"
        />
        <ActionError :action="store.saveProperties" />
        <v-btn
          type="submit"
          color="primary"
          variant="flat"
          :disabled="!changed || store.saveProperties.busy"
        >
          <v-spinner
            v-if="store.saveProperties.busy"
            class="me-2"
          />
          {{ $t('common.save') }}
        </v-btn>
      </v-form-column>
    </LoadErrorNotice>
  </section>
</template>
