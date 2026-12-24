import { computed, ref, watch, type Ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import type { Option } from '@shared/zod/common.dto'
import type { ModelValue, ModelValues } from '@/lib/modelForm'
import type { ModelValuesOf, ModelSchema } from '@/lib/modelSchema'
import { own } from '@/lib/own'
import type { EditorSlice, ModelDetail } from '@/store/slices'
import { useFieldText } from './useFieldText'
import { isSame } from './isSame'
import { useEditorDraft } from './useEditorDraft'

/** The keys of `F` whose value is a `V`. */
type KeysOf<F, V> = {
  [K in keyof F]-?: Exclude<F[K], undefined> extends V ? K : never
}[keyof F] &
  string

interface Binding<V> {
  id: string
  label: string
  help?: string
  error?: string
  modelValue: V
  'onUpdate:modelValue': (value: V) => void
}

/** The props of `CheckField`. */
export type CheckBinding = Binding<boolean>
/** The props of `TextField` and `TextAreaField`. */
export interface TextBinding extends Binding<string> {
  required: boolean
  valid: boolean
  placeholder?: string
  readonly?: boolean
}
/** The props of `SelectField`. */
export interface SelectBinding extends Binding<string> {
  required: boolean
  valid: boolean
  placeholder?: string
  options: Option[]
}
/** The props of `TagSelectField`: typed in, or chosen from the options when the field has some. */
export interface TagsBinding extends Binding<string[]> {
  required: boolean
  placeholder?: string
  options?: Option[]
}
/** The props of `MultiSelectField`. */
export interface MultiBinding extends Binding<string[]> {
  required: boolean
  options: Option[]
}
/** The props of `InterfacesField`. */
export interface InterfacesBinding extends MultiBinding {
  placeholder?: string
}

export interface ModelFormOptions<S extends ModelSchema> {
  /** The record's model, which types the form. */
  schema: S
  /** The store's editor of the record. */
  editor: EditorSlice<ModelValues, ModelDetail>
  /** The record in the drawer's route; undefined to create one. */
  id: () => string | undefined
  /** Route of the list, where the drawer closes to. */
  closeTo: string
  /** Where a save goes, read once it is accepted, e.g. a new record's own drawer; `closeTo` by default. */
  next?: () => string
  /**
   * Per field, the others whose editing hides its message from a save too (see
   * `useFieldErrors`), e.g. a hostname of the wrong IP version, when the transport changes.
   */
  dependsOn?: {
    [K in Exclude<keyof ModelValuesOf<S>, 'constructor'>]?: (keyof ModelValuesOf<S> & string)[]
  }
  /** A field's element has the id `<idPrefix>-<key>`. */
  idPrefix: string
  /** A field's texts are `<textBase>.fields.<key>`. */
  textBase: string
  /**
   * When a field applies, given the values being edited. One that does not is
   * neither checked nor, through `applies()`, shown. Without an entry a field
   * always applies. A field named `constructor` (Dnsmasq ranges) can have no
   * entry: every object literal has one, `Object`.
   */
  applies?: {
    [K in Exclude<keyof ModelValuesOf<S>, 'constructor'>]?: (draft: ModelValuesOf<S>) => boolean
  }
}

/**
 * The state of a record's form in a drawer, and the bindings of its fields.
 * The form draws its fields itself, one control per line:
 *
 *     const form = useModelForm({ schema: aclModel, editor, … })
 *
 *     <TextField v-bind="form.text('name')" />
 *     <SelectField v-if="form.revealed('action')" v-bind="form.select('action')" />
 *
 * Each binder returns exactly the props of its control, and takes only the keys
 * whose value that control edits: a check box on a text field does not type-check.
 * Loading, saving and the live checks are `useEditorDraft`'s.
 */
export function useModelForm<S extends ModelSchema>(options: ModelFormOptions<S>) {
  type F = ModelValuesOf<S>
  const { schema, editor, idPrefix, textBase } = options
  const conditions: Readonly<Record<string, ((draft: F) => boolean) | undefined>> =
    options.applies ?? {}
  const { t } = useTranslation()
  const text = useFieldText(textBase)

  /** The field's condition, if it has one, holds. */
  const holds = (key: string, values: F) => own(conditions, key)?.(values) ?? true

  /** Keys whose condition fails, which the checks skip. */
  const skipped = (): string[] => {
    const values = draft.value
    if (!values) return []
    return Object.keys(conditions).filter((key) => !holds(key, values))
  }

  const record = useEditorDraft<ModelValues, ModelDetail>({
    editor,
    id: options.id,
    closeTo: options.closeTo,
    next: options.next,
    dependsOn: options.dependsOn as Parameters<typeof useEditorDraft>[0]['dependsOn'],
    skip: skipped,
  })
  // The editor holds untyped values that `schema` read: typed here, once.
  const draft = record.draft as unknown as Ref<F | null>
  const saved = computed(() => editor.detail?.form as F | undefined)
  const advanced = ref(false)

  const valueOf = (key: string): ModelValue | undefined =>
    (draft.value as ModelValues | null)?.[key]
  const errorOf = (key: string) => own(record.errors.value, key)
  const isRequired = (key: string) => record.required.value.includes(key)
  const isValid = (key: string) => record.valid.value.includes(key)
  const isEmpty = (key: string) => [valueOf(key) ?? ''].flat().join('').trim() === ''
  const optionsOf = (key: string) => own(editor.detail?.options ?? {}, key)
  const placeholder = (key: string) =>
    text.placeholder(key) ?? (isRequired(key) ? t('app.form.required_placeholder') : undefined)

  function update(key: string, value: ModelValue) {
    if (draft.value) draft.value = { ...draft.value, [key]: value }
  }

  function base<V>(key: string, fallback: V): Binding<V> {
    const value = valueOf(key)
    return {
      id: `${idPrefix}-${key}`,
      label: text.label(key),
      help: text.help(key),
      error: errorOf(key),
      modelValue: value === undefined ? fallback : (value as V),
      'onUpdate:modelValue': (next: V) => update(key, next as ModelValue),
    }
  }
  const entry = (key: string) => ({
    required: isRequired(key),
    placeholder: placeholder(key),
  })

  /** The field needs the user: it has a message, or is empty though required. */
  const needsAttention = (key: string) =>
    errorOf(key) !== undefined || (isRequired(key) && isEmpty(key))

  // Fields that show only for what is wrong with them, by `applies` and by
  // `revealed`. The first keystroke may settle that: they stay for the rest of it.
  const keptApplied = ref<readonly string[]>([])
  const keptRevealed = ref<readonly string[]>([])
  watch(
    () => editor.detail,
    () => {
      keptApplied.value = []
      keptRevealed.value = []
    }
  )
  watch(
    () => {
      const values = draft.value
      const unmet = values ? skipped() : []
      return {
        // Until the condition holds: from then on it decides again.
        applied: unmet.filter(
          (key) => keptApplied.value.includes(key) || errorOf(key) !== undefined
        ),
        // Until the user shows, and hides, all advanced fields.
        revealed: advanced.value
          ? []
          : Object.keys(values ?? {}).filter(
              (key) => keptRevealed.value.includes(key) || needsAttention(key)
            ),
      }
    },
    ({ applied, revealed }) => {
      if (!isSame(applied, keptApplied.value)) keptApplied.value = applied
      if (!isSame(revealed, keptRevealed.value)) keptRevealed.value = revealed
    }
  )

  /**
   * The field is in the record and its condition holds (see `options.applies`).
   * One with a message from the firewall always shows, and stays while the user
   * corrects it.
   */
  function applies(key: keyof F & string): boolean {
    const values = draft.value
    if (!values || valueOf(key) === undefined) return false
    return holds(key, values) || errorOf(key) !== undefined || keptApplied.value.includes(key)
  }

  /**
   * An advanced field applies and shows: in advanced mode, or when it needs
   * attention, with a message or empty though required. It then stays while the
   * user fills it in.
   */
  function revealed(key: keyof F & string): boolean {
    return (
      applies(key) && (advanced.value || needsAttention(key) || keptRevealed.value.includes(key))
    )
  }

  return {
    get draft() {
      return draft.value
    },
    /** The values as loaded or last saved: the record's name in the heading. */
    get saved() {
      return saved.value
    },
    /** Shows the advanced fields; see `revealed`. */
    get advanced() {
      return advanced.value
    },
    set advanced(value: boolean) {
      advanced.value = value
    },
    /** The messages to show, by field. */
    get errors() {
      return record.errors.value
    },
    /** A check fails: Save stays disabled. */
    get invalid() {
      return record.invalid.value
    },
    /** A change waits for the firewall's answer: Save waits too. */
    get pending() {
      return record.pending.value
    },
    /** The user has unsaved edits (see `EditorDraft.dirty`). */
    get dirty() {
      return record.dirty.value
    },
    /** The props of the form's `EditorDrawer`: `<EditorDrawer v-bind="form.drawer" :title>`. */
    get drawer() {
      return record.drawer(`${idPrefix}-form`)
    },
    save: record.save,
    closeAfter: record.closeAfter,
    /** The id of an element of the form: `<idPrefix>-<part>`. */
    id: (part: string) => `${idPrefix}-${part}`,

    applies,
    revealed,
    /** Sets a field the user did not edit, e.g. one that follows another. */
    set: <K extends keyof F & string>(key: K, value: F[K]) => update(key, value as ModelValue),
    /** The options the firewall gives a field, to narrow them before passing them on. */
    options: (key: keyof F & string): Option[] => optionsOf(key) ?? [],

    check: (key: KeysOf<F, boolean>): CheckBinding => base(key, false),
    text: (key: KeysOf<F, string>): TextBinding => ({
      ...base(key, ''),
      ...entry(key),
      valid: isValid(key),
      ...(schema[key]?.readonly && { readonly: true }),
    }),
    select: (key: KeysOf<F, string>): SelectBinding => ({
      ...base(key, ''),
      ...entry(key),
      valid: isValid(key),
      options: optionsOf(key) ?? [],
    }),
    tags: (key: KeysOf<F, string[]>): TagsBinding => ({
      ...base<string[]>(key, []),
      ...entry(key),
      options: optionsOf(key),
    }),
    multi: (key: KeysOf<F, string[]>): MultiBinding => ({
      ...base<string[]>(key, []),
      required: isRequired(key),
      options: optionsOf(key) ?? [],
    }),
    interfaces: (key: KeysOf<F, string[]>): InterfacesBinding => ({
      ...base<string[]>(key, []),
      ...entry(key),
      options: optionsOf(key) ?? [],
    }),
  }
}

export type ModelFormHandle<S extends ModelSchema> = ReturnType<typeof useModelForm<S>>
