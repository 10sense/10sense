import type { ParseKeys } from 'i18next'
import { useTranslation } from 'i18next-vue'
import { keySegment } from '@shared/i18n/keys'

type FieldPart = 'label' | 'help' | 'help_link' | 'hint' | 'placeholder' | 'suffix'

/** Catalog key of a form field's text: `<base>.fields.<field>.<part>`. */
export const fieldKey = (base: string, field: string, part: string) =>
  `${base}.fields.${keySegment(field)}.${part}` as ParseKeys

/** Catalog key of a form card's legend: `<base>.sections.<slug>`. */
export const sectionLegendKey = (base: string, slug: string) =>
  `${base}.sections.${slug}` as ParseKeys

/**
 * Texts of a form's fields from the catalog:
 * `<base>.fields.<field>.<part>`, where `<field>` is the model field name
 * mapped through `keySegment`. Keys are derived from metadata, never from
 * user data; i18nCoverage.spec.ts checks that the derived labels exist.
 * Optional parts (help, hint, placeholder, suffix) are undefined when the catalog has
 * none for the field.
 */
export function useFieldText(base: string) {
  const { t, i18next } = useTranslation()
  const key = (field: string, part: string) => fieldKey(base, field, part)
  const optional = (field: string, part: FieldPart) =>
    i18next.exists(key(field, part)) ? t(key(field, part)) : undefined

  return {
    label: (field: string) => t(key(field, 'label')),
    help: (field: string) => optional(field, 'help'),
    /** The text of the link under the help, where the field has one (`ModelField.helpUrl`). */
    helpLink: (field: string) => optional(field, 'help_link'),
    hint: (field: string) => optional(field, 'hint'),
    placeholder: (field: string) => optional(field, 'placeholder'),
    /** The unit of the field's value. */
    suffix: (field: string) => optional(field, 'suffix'),
    /** The label of one option of a static select, e.g. `options.<value>`. */
    option: (field: string, value: string) => t(key(field, `options.${keySegment(value)}`)),
    /** A section legend: `<base>.sections.<slug>`. */
    section: (slug: string) => t(sectionLegendKey(base, slug)),
  }
}
