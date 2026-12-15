import type { OptionList } from '@shared/zod/common.dto'
import type { IssuerSubjectSchema } from '@shared/zod/settings/certificates/shared.dto'
import type { z } from 'zod'

// Pure parts that the stores of authorities and certificates share. Each store
// keeps its own requests: the endpoints differ.

/**
 * The catalog section whose `fields.<field>.label` a shared form part uses: no
 * label is shared between forms.
 */
export type TextBase = 'settings.certificates.authorities' | 'settings.certificates.certificates'

/** The subject of an authority or certificate, as the model names its fields. */
export interface SubjectForm {
  /** A country code. */
  country: string
  state: string
  city: string
  organization: string
  organizationalunit: string
  email: string
  commonname: string
}

/** What choosing an issuer fills in, as upstream's page does. */
export type IssuerPrefill = Partial<
  Pick<SubjectForm, 'country' | 'state' | 'city' | 'organization' | 'email'> & {
    ocsp_uri: string
  }
>

/** Seconds since the epoch, from the string the model holds. */
export function epochOf(value: string): number | null {
  const seconds = value.trim() === '' ? NaN : Number(value)
  return Number.isFinite(seconds) ? seconds : null
}

/** The answer has the record's node: an empty one (`[]`, `{}`) is not a record to start from. */
export function isNode<T extends object>(value: T | undefined): value is T {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.keys(value).length > 0
  )
}

/** The options of the methods that the drawer offers, in its order; the labels are the firewall's. */
export function onlyMethods(list: OptionList | undefined, methods: readonly string[]): OptionList {
  return Object.fromEntries(
    methods.flatMap((method) => {
      const entry = list?.[method]
      return entry ? [[method, entry]] : []
    })
  )
}

/** The fields of a record that make up its subject. */
export interface SubjectRecord extends SubjectForm {
  /** The certificate's own subject, as `/C=NL/CN=...`; '' when the firewall gave none. */
  name: string
}

/** The value of an attribute in a certificate's name (`/C=NL/CN=x`); undefined when it has none. */
function attributeOf(name: string, key: string): string | undefined {
  return new RegExp(`(?:^|/)${key}=([^/]*)`).exec(name)?.[1]
}

/**
 * The subject of a record that exists. The model gives the country a default
 * (NL), and upstream drops a country that is not in its list (`C=UK`) and keeps
 * that default, so one is shown only if the certificate's own name has exactly
 * the selected one: otherwise the form would claim a country that the
 * certificate does not have. Without a name there is nothing to check it against.
 */
export function subjectOf(record: SubjectRecord): SubjectForm {
  const hasCountry = !record.name || attributeOf(record.name, 'C') === record.country
  return {
    commonname: record.commonname,
    country: hasCountry ? record.country : '',
    state: record.state,
    city: record.city,
    organization: record.organization,
    organizationalunit: record.organizationalunit,
    email: record.email,
  }
}

/** The attributes that upstream's `dn()` can write back: the seven fields of the subject. */
const KNOWN_ATTRIBUTES = ['C', 'ST', 'L', 'O', 'OU', 'emailAddress', 'CN']

/**
 * Whether a certificate's name holds only what the form's seven subject fields
 * can hold, each once. Anything else (a domain component, a serial number, a
 * second unit) would be lost or mangled when the firewall builds a new subject
 * from the fields. A value that contains `/X=` is taken for an attribute: that
 * only refuses more.
 */
export function isSubjectComplete(name: string | undefined): boolean {
  if (name === undefined) return true
  const keys = [...name.matchAll(/\/([A-Za-z0-9.]+)=/g)].map((match) => match[1]!)
  return keys.every((key) => KNOWN_ATTRIBUTES.includes(key)) && new Set(keys).size === keys.length
}

/** What an answer of `ca_info/{caref}` fills in; nothing for one that is not a subject. */
export function issuerPrefillOf(answer: z.infer<typeof IssuerSubjectSchema>): IssuerPrefill {
  if (Array.isArray(answer)) return {}
  const { country, state, city, organization, email, ocsp_uri } = answer
  return Object.fromEntries(
    Object.entries({ country, state, city, organization, email, ocsp_uri }).filter(
      ([, value]) => value
    )
  )
}
