import { computed, watch, type Ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import type { ParseKeys } from 'i18next'
import type { Message } from '@shared/i18n/message'
import type { Option } from '@shared/zod/common.dto'
import type { ModelValue, ModelValues } from '@/lib/model/wire'
import { schemaFields, type ModelValuesOf, type ModelSchema } from '@/lib/model/schema'
import { own } from '@/lib/own'
import type { ActionSlice, EditorSlice, ModelDetail } from '@/store/slices'
import type { AdvancedPanelProps } from '../components/form/AdvancedPanel.vue'
import { fieldBinders } from '../components/form/fieldBinders'
import { panelState } from '../components/form/panelState'
import { formFieldsContext } from '../components/form/settingsLayout'
import { isSame } from './isSame'
import type {
  CheckBinding,
  InterfacesBinding,
  MultiBinding,
  SelectBinding,
  TagsBinding,
  TextBinding,
} from '../components/form/fieldBinding'
import { useFieldText } from './useFieldText'
import { useEditorDraft } from './useEditorDraft'

/** The keys of `F` whose value is a `V`. */
type KeysOf<F, V> = {
  [K in keyof F]-?: Exclude<F[K], undefined> extends V ? K : never
}[keyof F] &
  string

export interface RecordFormOptions<S extends ModelSchema> {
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
  /**
   * Loads the defaults, those of a new record, once the record is there: a
   * closed `panel` then tells how many of its fields differ from them.
   */
  defaults?: boolean
  /**
   * The record's name, from its values as loaded or last saved: `name`, for
   * the heading, and what the removal's notification calls it.
   */
  name?: (saved: ModelValuesOf<S>) => string
  /** The store's removal of the record (`recordSlices`): the drawer's `removal`. */
  removal?: ActionSlice<[id: string, name: string]>
  /**
   * Why something the fields need did not load, e.g. the names of their values:
   * the drawer says so in place of the form, unless the record itself did not load.
   */
  lookupError?: () => Message[] | null
}

/** The props of `RecordRemoval`, and its `confirm` handler. */
export interface RemovalBinding {
  id: string
  action: ActionSlice<[id: string, name: string]>
  title: string
  message: string
  label: string
  onConfirm: () => void
}

/**
 * The state of a record's form in a drawer, and the bindings of its fields.
 * The form draws its fields itself, one control per line:
 *
 *     const form = useRecordForm({ schema: aclModel, editor, … })
 *
 *     <TextField v-bind="form.text('name')" />
 *     <AdvancedPanel v-bind="form.panel('action')">
 *       <SelectField v-bind="form.select('action')" />
 *     </AdvancedPanel>
 *
 * Each binder returns exactly the props of its control (`fieldBinders`), and
 * takes only the keys whose value that control edits: a check box on a text
 * field does not type-check. Fields that take their codec's own control can
 * also go by key, several at once: `<FormFields :keys="['name', 'port']" />`,
 * and `<SettingsPanel :keys>` for advanced ones.
 * Loading, saving and the live checks are `useEditorDraft`'s.
 *
 * The drawer's title is `<textBase>.title_one`, or for a new record
 * `<textBase>.new`, else `<textBase>.add`; a drawer with another passes its
 * own `:title`. With `removal`, the
 * record's danger zone is `<RecordRemoval v-if="id" v-bind="form.removal" />`,
 * its texts `<textBase>.remove.title`, `.message` and `.label`.
 */
export function useRecordForm<S extends ModelSchema>(options: RecordFormOptions<S>) {
  type F = ModelValuesOf<S>
  const { schema, editor, idPrefix, textBase } = options
  const conditions: Readonly<Record<string, ((draft: F) => boolean) | undefined>> =
    options.applies ?? {}
  const { t, i18next } = useTranslation()
  const text = useFieldText(textBase)
  /** A text of the form itself, `<textBase>.<part>`; undefined where the catalog has none. */
  const formText = (part: string, params: Record<string, string> = {}): string | undefined => {
    // Called for each use: `exists` narrows a variable to every key of the catalog.
    const key = () => `${textBase}.${part}` as ParseKeys
    // The key is made here, so `t` cannot tell which parameters its text takes.
    const translate = t as (key: ParseKeys, params: Record<string, string>) => string
    return i18next.exists(key()) ? translate(key(), params) : undefined
  }

  /** Keys whose condition fails, which the checks skip. */
  const skipped = (): string[] => {
    const values = draft.value
    if (!values) return []
    return Object.entries(conditions)
      .filter(([, holds]) => holds !== undefined && !holds(values))
      .map(([key]) => key)
  }

  const record = useEditorDraft<ModelValues, ModelDetail>({
    editor,
    id: options.id,
    closeTo: options.closeTo,
    next: options.next,
    dependsOn: options.dependsOn as Parameters<typeof useEditorDraft>[0]['dependsOn'],
    skip: skipped,
    fields: () => (draft.value ? fieldsContext : undefined),
  })
  // The editor holds untyped values that `schema` read: typed here, once.
  const draft = record.draft as unknown as Ref<F | null>
  const saved = computed(() => editor.detail?.form as F | undefined)
  if (options.defaults) {
    watch(
      () => editor.detail,
      (detail) => {
        if (detail) void editor.loadDefaults?.()
      },
      { immediate: true }
    )
  }

  const valueOf = (key: string): ModelValue | undefined =>
    (draft.value as ModelValues | null)?.[key]
  const errorOf = (key: string) => own(record.errors.value, key)
  const isRequired = (key: string) => record.required.value.includes(key)
  const isValid = (key: string) => record.valid.value.includes(key)
  const optionsOf = (key: string) => own(editor.detail?.options ?? {}, key)
  function update(key: string, value: ModelValue) {
    if (draft.value) draft.value = { ...draft.value, [key]: value }
  }

  const bind = fieldBinders({
    idPrefix,
    text,
    requiredPlaceholder: t('app.form.required_placeholder'),
    valueOf,
    errorOf,
    isRequired,
    isValid,
    optionsOf,
    inputmodeOf: (key) => editor.validator?.inputmode?.(key),
    isReadonly: (key) => schema[key]?.readonly === true,
    update,
  })

  /**
   * The field is in the record and its condition holds (see `options.applies`).
   * One with a message from the firewall always shows.
   */
  function applies(key: keyof F & string): boolean {
    const values = draft.value
    if (!values || valueOf(key) === undefined) return false
    if (errorOf(key) !== undefined) return true
    return own(conditions, key)?.(values) ?? true
  }

  /** The field differs from a new record's, once the defaults are there (`options.defaults`). */
  function isCustomized(key: string): boolean {
    const defaults = editor.defaults
    return (
      !!defaults &&
      key in defaults &&
      // An auto-numbered field's default is the next free number, never the record's own.
      !editor.validator?.numbered?.(key) &&
      !isSame(valueOf(key), defaults[key as keyof F])
    )
  }

  /**
   * The props of `AdvancedPanel`, or of a `collapsible` `SectionCard`, around the
   * fields `keys`: all those in it, as one it is not told of would not open it.
   */
  function panel(...keys: (keyof F & string)[]): Required<AdvancedPanelProps> {
    return panelState(
      keys.filter(applies),
      { values: draft.value ?? {}, ...record.holding.value },
      isCustomized
    )
  }

  /** For what places the fields by key in the drawer (`FormFields`, `SettingsPanel`). */
  const modelFields = schemaFields(schema)
  const fieldsContext = formFieldsContext({
    fields: () => modelFields,
    textBase: () => textBase,
    idPrefix: () => idPrefix,
    values: () => draft.value as ModelValues | null,
    options: () => editor.detail?.options,
    hidden: skipped,
    checks: record,
    isCustomized,
    update,
  })

  /** The record as loaded or last saved, by its name; empty for a new one. */
  const name = computed(() => {
    const values = editor.detail?.form
    if (options.id() === undefined || values === undefined || !options.name) return ''
    return options.name(values as unknown as F)
  })

  return {
    get draft() {
      return draft.value
    },
    /** The record's name (see `options.name`): `<RecordHeading v-if="form.name" :name="form.name" />`. */
    get name() {
      return name.value
    },
    /**
     * The props of the record's `RecordRemoval`, for a form with
     * `options.removal`: `<RecordRemoval v-if="id" v-bind="form.removal" />`.
     */
    get removal(): RemovalBinding {
      const action = options.removal
      if (!action) throw new Error(`The form ${idPrefix} has no removal.`)
      return {
        id: `${idPrefix}-danger`,
        action,
        // The texts may name the record.
        title: formText('remove.title', { name: name.value }) ?? '',
        message: formText('remove.message', { name: name.value }) ?? '',
        label: formText('remove.label', { name: name.value }) ?? '',
        onConfirm() {
          const id = options.id()
          if (id !== undefined) void record.closeAfter(() => action.run(id, name.value))
        },
      }
    },
    /** The values as loaded or last saved: the record's name in the heading. */
    get saved() {
      return saved.value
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
    /** The user has tried to save while a check failed: every failing field shows its message. */
    get attempted() {
      return record.attempts.value > 0
    },
    /** The props of the form's `FormDrawer`: `<FormDrawer v-bind="form.drawer">`. */
    get drawer() {
      const title =
        (options.id() === undefined
          ? (formText('new') ?? formText('add'))
          : formText('title_one')) ?? ''
      const drawer = record.drawer(`${idPrefix}-form`)
      const loadError = editor.loadError ?? options.lookupError?.()
      return { ...drawer, title, ...(loadError && { editor: { ...drawer.editor, loadError } }) }
    },
    save: record.save,
    closeAfter: record.closeAfter,
    /** The id of an element of the form: `<idPrefix>-<part>`. */
    id: (part: string) => `${idPrefix}-${part}`,

    applies,
    panel,
    /** Sets a field the user did not edit, e.g. one that follows another. */
    set: <K extends keyof F & string>(key: K, value: F[K]) => update(key, value as ModelValue),
    /** The options the firewall gives a field, to narrow them before passing them on. */
    options: (key: keyof F & string): Option[] => optionsOf(key) ?? [],

    check: (key: KeysOf<F, boolean>): CheckBinding => bind.check(key),
    text: (key: KeysOf<F, string>): TextBinding => bind.text(key),
    select: (key: KeysOf<F, string>): SelectBinding => bind.select(key),
    tags: (key: KeysOf<F, string[]>): TagsBinding => bind.tags(key),
    multi: (key: KeysOf<F, string[]>): MultiBinding => bind.multi(key),
    interfaces: (key: KeysOf<F, string[]>): InterfacesBinding => bind.interfaces(key),
  }
}

export type RecordFormHandle<S extends ModelSchema> = ReturnType<typeof useRecordForm<S>>
