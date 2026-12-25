<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { useFormContext } from '@/features/app/composables/useFormChecks'
import type { ModelField, ModelOptions, ModelValue, ModelValues } from '@/lib/modelForm'
import { own } from '@/lib/own'
import CheckField from './CheckField.vue'
import InterfacesField from './InterfacesField.vue'
import MultiSelectField from './MultiSelectField.vue'
import SelectField from './SelectField.vue'
import TagSelectField from './TagSelectField.vue'
import TextAreaField from './TextAreaField.vue'
import TextField from './TextField.vue'
import { shownFields } from './shownFields'
import type { CustomFieldProps } from './customField'

/**
 * The controls of model fields (see `lib/modelForm`), in the order given.
 * Texts come from the catalog under `<textBase>.fields.<key>` (label, help,
 * placeholder, suffix); a field's element has the id `<idPrefix>-<key>`. Which fields
 * show: see `shownFields`.
 */
const props = defineProps<{
  fields: readonly ModelField[]
  values: ModelValues
  options?: ModelOptions
  errors: Record<string, string>
  idPrefix: string
  textBase: string
  /** Keys not to show, e.g. those that do not apply to the record's type. */
  hidden?: readonly string[]
  /** Keys of the fields that must have a value: their labels are marked. */
  required?: readonly string[]
  /** Keys of changed fields that pass their checks: shown as valid. */
  valid?: readonly string[]
}>()
const emit = defineEmits<{ update: [key: string, value: ModelValue] }>()
defineSlots<{
  /**
   * The control of a `custom` field, in its place among the others: given its
   * texts, state and value, and `update` to change it.
   */
  custom?(props: CustomFieldProps): unknown
}>()

const { t } = useTranslation()
/** The form around: a number field's keyboard comes from its checks. */
const form = useFormContext()
// The base is fixed for the life of the form.
const text = useFieldText(props.textBase)

const isRequired = (key: string) => props.required?.includes(key) ?? false
const isValid = (key: string) => props.valid?.includes(key) ?? false
/** The field's own placeholder; else "Required" in a required field. */
const placeholder = (key: string) =>
  text.placeholder(key) ?? (isRequired(key) ? t('app.form.required_placeholder') : undefined)

const shown = computed(() =>
  shownFields(props.fields, {
    values: props.values,
    errors: props.errors,
    hidden: props.hidden,
  })
)

const errorOf = (key: string) => own(props.errors, key)
/** The link under a field's help, where it has one. */
const helpLinkOf = ({ key, helpUrl }: ModelField) => {
  const label = helpUrl ? text.helpLink(key) : undefined
  return helpUrl && label ? { href: helpUrl, text: label } : undefined
}
const optionsOf = (key: string) => own(props.options ?? {}, key) ?? []

const id = (key: string) => `${props.idPrefix}-${key}`
const str = (key: string) => {
  const value = props.values[key]
  return typeof value === 'string' ? value : ''
}
const list = (key: string) => {
  const value = props.values[key]
  return Array.isArray(value) ? value : []
}
</script>

<template>
  <template
    v-for="field in shown"
    :key="field.key"
  >
    <CheckField
      v-if="field.kind === 'check'"
      :id="id(field.key)"
      :model-value="values[field.key] === true"
      :label="text.label(field.key)"
      :help="text.help(field.key)"
      :error="errorOf(field.key)"
      @update:model-value="emit('update', field.key, $event)"
    />
    <SelectField
      v-else-if="field.kind === 'select'"
      :id="id(field.key)"
      :model-value="str(field.key)"
      :label="text.label(field.key)"
      :help="text.help(field.key)"
      :placeholder="placeholder(field.key)"
      :options="optionsOf(field.key)"
      :required="isRequired(field.key)"
      :valid="isValid(field.key)"
      :error="errorOf(field.key)"
      @update:model-value="emit('update', field.key, $event)"
    />
    <MultiSelectField
      v-else-if="field.kind === 'multi'"
      :id="id(field.key)"
      :model-value="list(field.key)"
      :label="text.label(field.key)"
      :help="text.help(field.key)"
      :options="optionsOf(field.key)"
      :required="isRequired(field.key)"
      :error="errorOf(field.key)"
      @update:model-value="emit('update', field.key, $event)"
    />
    <InterfacesField
      v-else-if="field.kind === 'interfaces'"
      :id="id(field.key)"
      :model-value="list(field.key)"
      :label="text.label(field.key)"
      :help="text.help(field.key)"
      :placeholder="placeholder(field.key)"
      :options="optionsOf(field.key)"
      :required="isRequired(field.key)"
      :error="errorOf(field.key)"
      @update:model-value="emit('update', field.key, $event)"
    />
    <TagSelectField
      v-else-if="field.kind === 'choices'"
      :id="id(field.key)"
      :model-value="list(field.key)"
      :label="text.label(field.key)"
      :help="text.help(field.key)"
      :options="optionsOf(field.key)"
      :placeholder="placeholder(field.key)"
      :required="isRequired(field.key)"
      :error="errorOf(field.key)"
      @update:model-value="emit('update', field.key, $event)"
    />
    <TagSelectField
      v-else-if="field.kind === 'tags'"
      :id="id(field.key)"
      :model-value="list(field.key)"
      :label="text.label(field.key)"
      :help="text.help(field.key)"
      :help-link="helpLinkOf(field)"
      :placeholder="placeholder(field.key)"
      :required="isRequired(field.key)"
      :error="errorOf(field.key)"
      @update:model-value="emit('update', field.key, $event)"
    />
    <TextAreaField
      v-else-if="field.kind === 'textarea'"
      :id="id(field.key)"
      :model-value="str(field.key)"
      :label="text.label(field.key)"
      :help="text.help(field.key)"
      :placeholder="placeholder(field.key)"
      :required="isRequired(field.key)"
      :valid="isValid(field.key)"
      :error="errorOf(field.key)"
      @update:model-value="emit('update', field.key, $event)"
    />
    <slot
      v-else-if="field.kind === 'custom'"
      name="custom"
      :field="field"
      :id="id(field.key)"
      :value="str(field.key)"
      :label="text.label(field.key)"
      :help="text.help(field.key)"
      :required="isRequired(field.key)"
      :valid="isValid(field.key)"
      :error="errorOf(field.key)"
      :update="(value: string) => emit('update', field.key, value)"
      :values="values"
    />
    <TextField
      v-else
      :id="id(field.key)"
      :model-value="str(field.key)"
      :label="text.label(field.key)"
      :help="text.help(field.key)"
      :placeholder="placeholder(field.key)"
      :type="field.kind === 'password' ? 'password' : undefined"
      :inputmode="field.kind === 'number' ? 'numeric' : form?.inputmodeOf(field.key)"
      :readonly="field.readonly"
      :suffix="text.suffix(field.key)"
      :required="isRequired(field.key)"
      :valid="isValid(field.key)"
      :error="errorOf(field.key)"
      @update:model-value="emit('update', field.key, $event)"
    />
  </template>
</template>
