import type { ModelField, ModelFieldKind } from './modelForm'

/**
 * A record's model, as the firewall stores it: how each field reads back from
 * `get` and is written to `set`, and nothing about how a form draws it. The
 * form picks its controls, order and layout in its own template.
 *
 *     export const aclModel = defineModel({
 *       enabled: bool(),
 *       name: text(),
 *       action: option(),
 *       networks: list(),
 *     })
 *     export type AclForm = ModelValuesOf<typeof aclModel>
 *     // { enabled: boolean; name: string; action: string; networks: string[] }
 */

/** How a field is read and written. */
export type CodecType =
  /** BooleanField, "0"/"1"; or an OptionField of two values (`on`/`off`). */
  | 'bool'
  /** A plain value. */
  | 'text'
  /** One value of an OptionList; its options come with it. */
  | 'option'
  /** Several values of an OptionList; its options come with it. */
  | 'options'
  /** Several values without options: AsList fields, CSV text. */
  | 'list'

export interface Codec<V, Optional extends boolean = boolean> {
  readonly type: CodecType
  /** Not in every release: without it in the answer, it is neither read nor written. */
  readonly optional?: Optional
  /** Shown, never written nor checked, as upstream's `info` fields. */
  readonly readonly?: boolean
  /** A `bool` over an OptionField: checked is `on`, unchecked `off`. */
  readonly option?: { on: string; off: string }
  /** A `bool` of a field that turns something off ("Disable …"): checked while the firewall has "0". */
  readonly inverted?: boolean
  /** A `list` whose values are joined by something else than a comma. */
  readonly separator?: string
  /** Only for typing: the value in the form. */
  readonly __value?: V
}

interface Modifiers<Optional extends boolean> {
  optional?: Optional
  readonly?: boolean
}

const codec =
  <V>(type: CodecType) =>
  <Optional extends boolean = false>(modifiers: Modifiers<Optional> = {}): Codec<V, Optional> => ({
    type,
    ...modifiers,
  })

export const text = codec<string>('text')
export const option = codec<string>('option')
export const options = codec<string[]>('options')
/** `separator` for a field that joins its values otherwise, e.g. by lines (`'\n'`). */
export const list = <Optional extends boolean = false>(
  modifiers: Modifiers<Optional> & { separator?: string } = {}
): Codec<string[], Optional> => ({ type: 'list', ...modifiers })
export const bool = <Optional extends boolean = false>(
  modifiers: Modifiers<Optional> & {
    option?: { on: string; off: string }
    inverted?: boolean
  } = {}
): Codec<boolean, Optional> => ({ type: 'bool', ...modifiers })

export type ModelSchema = Readonly<Record<string, Codec<unknown>>>

type ValueOf<C> = C extends Codec<infer V> ? V : never
type OptionalKeys<S> = { [K in keyof S]: S[K] extends Codec<unknown, true> ? K : never }[keyof S]

/** The form's values: an `optional` field may be missing. */
export type ModelValuesOf<S extends ModelSchema> = {
  -readonly [K in Exclude<keyof S, OptionalKeys<S>>]: ValueOf<S[K]>
} & {
  -readonly [K in OptionalKeys<S>]?: ValueOf<S[K]>
}

/** Names a model; returns it as given, typed. */
export const defineModel = <S extends ModelSchema>(schema: S): S => schema

const kinds: Record<CodecType, ModelFieldKind> = {
  bool: 'check',
  text: 'text',
  option: 'select',
  options: 'multi',
  list: 'tags',
}

/**
 * The model as `ModelField`s, for `readModel`, `writeModel` and
 * `modelValidator`, which read only the codec of a field's kind.
 */
export function schemaFields(schema: ModelSchema): ModelField[] {
  return Object.entries(schema).map(
    ([key, { type, optional, readonly, option, inverted, separator }]) => ({
      key,
      kind: kinds[type],
      ...(optional && { optional }),
      ...(readonly && { readonly }),
      ...(option && { option }),
      ...(inverted && { inverted }),
      ...(separator && { separator }),
    })
  )
}
