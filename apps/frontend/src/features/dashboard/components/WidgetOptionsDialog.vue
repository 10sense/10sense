<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import AppDialog from '@/features/app/components/AppDialog.vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { useDashboardStore } from '../stores/dashboardStore'
import {
  dependentChoices,
  dependentValue,
  optionValues,
  resolveOptions,
  type ResolvedOptions,
} from '../widgets/options'
import { widgetTypes } from '../widgets/registry'

/**
 * The options of the instance `store.configuring`, from its type's schema
 * (upstream's showOptionsDialog). They start as the widget reads them, defaults
 * included, and go into the draft of the dashboard on Apply.
 */
const { t } = useTranslation()
const store = useDashboardStore()
const id = useId()

const instance = computed(() => store.instances.find((item) => item.id === store.configuring))
const type = computed(() => (instance.value ? widgetTypes[instance.value.type] : undefined))

const open = computed({
  get: () => !!instance.value && !!type.value?.options,
  set: (value) => {
    if (!value) store.configuring = null
  },
})

const options = ref<ResolvedOptions | null>(null)
const values = ref<Record<string, unknown>>({})
const failed = ref(false)

watch(
  instance,
  async (current, previous) => {
    if (current?.id === previous?.id) return
    options.value = null
    failed.value = false
    const schema = current && widgetTypes[current.type]?.options
    if (!schema) return
    try {
      const resolved = await resolveOptions(schema)
      if (store.configuring !== current.id) return
      values.value = optionValues(resolved, current.widget ?? {})
      options.value = resolved
    } catch (cause) {
      console.error('Failed to load the widget options', cause)
      failed.value = true
    }
  },
  { immediate: true }
)

// A dependent select follows the one it depends on: another category, another subject.
watch(
  values,
  (current) => {
    for (const [key, option] of Object.entries(options.value ?? {})) {
      if (option.type !== 'select_dependent') continue
      const fitting = dependentValue(dependentChoices(option, current), current[key])
      if (fitting !== current[key]) current[key] = fitting
    }
  },
  { deep: true }
)

// The model of each field, typed by the option it is for.
const text = (key: string) => ({
  modelValue: String(values.value[key] ?? ''),
  'onUpdate:modelValue': (value: string) => (values.value[key] = value),
})
const list = (key: string) => ({
  modelValue: (values.value[key] as string[] | undefined) ?? [],
  'onUpdate:modelValue': (value: string[]) => (values.value[key] = value),
})
const check = (key: string) => ({
  modelValue: !!values.value[key],
  'onUpdate:modelValue': (value: boolean) => (values.value[key] = value),
})

function apply() {
  if (!instance.value) return
  // Keys this schema does not name stay, as another GUI may use them.
  store.setWidgetOptions(instance.value.id, { ...instance.value.widget, ...values.value })
  open.value = false
}
</script>

<template>
  <AppDialog
    v-model="open"
    :title="$t('dashboard.options.title', { title: type ? t(type.titleKey) : '' })"
    wide
  >
    <v-alert
      v-if="failed"
      color="error"
    >
      {{ $t('dashboard.options.failed') }}
    </v-alert>
    <p
      v-else-if="!options"
      class="mb-0"
    >
      {{ $t('dashboard.loading') }}
    </p>
    <div
      v-else
      class="d-flex flex-column ga-4"
    >
      <template
        v-for="(option, key) in options"
        :key="key"
      >
        <SelectField
          v-if="option.type === 'select'"
          :id="`${id}-${key}`"
          :label="$t(option.label)"
          :options="option.choices ?? []"
          v-bind="text(key)"
        />
        <SelectField
          v-else-if="option.type === 'select_dependent'"
          :id="`${id}-${key}`"
          :label="$t(option.label)"
          :options="dependentChoices(option, values)"
          v-bind="text(key)"
        />
        <MultiSelectField
          v-else-if="option.type === 'select_multiple'"
          :id="`${id}-${key}`"
          :label="$t(option.label)"
          :options="option.choices ?? []"
          v-bind="list(key)"
        />
        <TextAreaField
          v-else-if="option.type === 'textarea'"
          :id="`${id}-${key}`"
          :label="$t(option.label)"
          :rows="8"
          v-bind="text(key)"
        />
        <TextField
          v-else-if="option.type === 'text'"
          :id="`${id}-${key}`"
          :label="$t(option.label)"
          v-bind="text(key)"
        />
        <CheckField
          v-else
          :id="`${id}-${key}`"
          :label="$t(option.label)"
          v-bind="check(key)"
        />
      </template>
    </div>
    <template #footer="{ cancel }">
      <v-btn
        variant="text"
        @click="cancel"
      >
        {{ $t('common.cancel') }}
      </v-btn>
      <v-btn
        color="primary"
        variant="flat"
        :disabled="!options"
        @click="apply"
      >
        {{ $t('common.apply') }}
      </v-btn>
    </template>
  </AppDialog>
</template>
