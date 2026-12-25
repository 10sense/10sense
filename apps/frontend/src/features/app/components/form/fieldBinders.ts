import type { Option } from '@shared/zod/common.dto'
import type { ModelValue } from '@/lib/model/wire'
import type { useFieldText } from '@/features/app/composables/useFieldText'
import type {
  CheckBinding,
  FieldBinding,
  InterfacesBinding,
  MultiBinding,
  SelectBinding,
  TagsBinding,
  TextBinding,
} from './fieldBinding'

/** What a form knows of its fields, by key: all a binder needs. */
export interface BinderSource {
  /** A field's element has the id `<idPrefix>-<key>`. */
  idPrefix: string
  /** The fields' texts (`useFieldText` of the form's text base). */
  text: ReturnType<typeof useFieldText>
  /** "Required", the placeholder of a required field without one of its own. */
  requiredPlaceholder: string
  valueOf(key: string): ModelValue | undefined
  errorOf(key: string): string | undefined
  isRequired(key: string): boolean
  isValid(key: string): boolean
  /** The options the firewall gives the field; undefined when it gives none. */
  optionsOf(key: string): Option[] | undefined
  /** The keyboard of a field that only takes a number, by the form's checks. */
  inputmodeOf(key: string): 'numeric' | 'decimal' | undefined
  isReadonly(key: string): boolean
  update(key: string, value: ModelValue): void
}

/**
 * The binders of a form's fields: each returns exactly the props of its
 * control, for `<TextField v-bind="bind.text('name')" />`. The same in a
 * record's drawer (`useRecordForm`, which types the keys) and in a settings tab
 * (`SettingsForm`'s slot), so a field gets the same props either way.
 */
export function fieldBinders(source: BinderSource) {
  const { idPrefix, text } = source
  const placeholder = (key: string) =>
    text.placeholder(key) ?? (source.isRequired(key) ? source.requiredPlaceholder : undefined)

  function base<V>(key: string, fallback: V): FieldBinding<V> {
    const value = source.valueOf(key)
    return {
      id: `${idPrefix}-${key}`,
      label: text.label(key),
      help: text.help(key),
      error: source.errorOf(key),
      modelValue: value === undefined ? fallback : (value as V),
      'onUpdate:modelValue': (next: V) => source.update(key, next as ModelValue),
    }
  }
  const entry = (key: string) => ({
    required: source.isRequired(key),
    placeholder: placeholder(key),
  })

  return {
    check: (key: string): CheckBinding => base(key, false),
    text: (key: string): TextBinding => {
      const inputmode = source.inputmodeOf(key)
      return {
        ...base(key, ''),
        ...entry(key),
        valid: source.isValid(key),
        ...(source.isReadonly(key) && { readonly: true }),
        ...(inputmode && { inputmode }),
      }
    },
    select: (key: string): SelectBinding => ({
      ...base(key, ''),
      ...entry(key),
      valid: source.isValid(key),
      options: source.optionsOf(key) ?? [],
    }),
    tags: (key: string): TagsBinding => ({
      ...base<string[]>(key, []),
      ...entry(key),
      options: source.optionsOf(key),
    }),
    multi: (key: string): MultiBinding => ({
      ...base<string[]>(key, []),
      required: source.isRequired(key),
      options: source.optionsOf(key) ?? [],
    }),
    interfaces: (key: string): InterfacesBinding => ({
      ...base<string[]>(key, []),
      ...entry(key),
      options: source.optionsOf(key) ?? [],
    }),
  }
}

export type FieldBinders = ReturnType<typeof fieldBinders>
