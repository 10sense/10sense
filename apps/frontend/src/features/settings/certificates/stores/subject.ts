import { optionsOf, selectedOf, type Option, type OptionList } from '@shared/zod/common.dto'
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

/** The key that the firewall makes. */
export interface KeyForm {
  key_type: string
  digest: string
}

/** Who signs, and for how long. */
export interface SigningForm {
  /** The reference of the issuing authority; empty for self-signed. */
  caref: string
  /** Days. */
  lifetime: string
}

/** What a form that creates something issued by the firewall holds in common. */
export interface IssuedForm extends SubjectForm, KeyForm, SigningForm {
  ocsp_uri: string
}

/** What choosing an issuer fills in, as upstream's page does. */
export type IssuerPrefill = Partial<
  Pick<IssuedForm, 'country' | 'state' | 'city' | 'organization' | 'email' | 'ocsp_uri'>
>

/** Seconds since the epoch, from the string the model holds. */
export function epochOf(value: string): number | null {
  const seconds = value.trim() === '' ? NaN : Number(value)
  return Number.isFinite(seconds) ? seconds : null
}

/** The label of the selected option; '' when none is. */
export function labelOf(list: OptionList | undefined): string {
  return (
    Object.values(list ?? {}).find((option) => option.selected === 1 || option.selected === true)
      ?.value ?? ''
  )
}

export const optionsFrom = (list: OptionList | undefined): Option[] => (list ? optionsOf(list) : [])

/** The fields of a record of `get` that make up its subject. */
export interface SubjectRecord extends Omit<SubjectForm, 'country'> {
  country?: OptionList | undefined
  /** The certificate's own subject, as `/C=NL/CN=...`. */
  name?: string | undefined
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
  const selected = selectedOf(record.country ?? {})
  const hasCountry = record.name === undefined || attributeOf(record.name, 'C') === selected
  return {
    commonname: record.commonname,
    country: hasCountry ? selected : '',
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
