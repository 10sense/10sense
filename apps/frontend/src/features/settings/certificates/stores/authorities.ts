import { defineStore } from 'pinia'
import { msg, text } from '@shared/i18n/message'
import { SaveResultSchema, selectedOf, type Option } from '@shared/zod/common.dto'
import {
  AuthorityItemSchema,
  AuthoritySearchSchema,
} from '@shared/zod/settings/certificates/authorities.dto'
import {
  CertificateDumpSchema,
  GeneratedFileSchema,
  IssuerSubjectSchema,
} from '@shared/zod/settings/certificates/shared.dto'
import { getJson, postJson, postSearch } from '@/lib/api'
import { downloadFailure, saveText } from '@/lib/download'
import { actionSlice, editorSlice, listSlice } from '@/store/slices'
import {
  epochOf,
  issuerPrefillOf,
  labelOf,
  optionsFrom,
  subjectOf,
  type IssuedForm,
  type IssuerPrefill,
  type SubjectForm,
} from './subject'

/** What the issuer column says about a row. */
export type AuthorityIssuer =
  /** No issuer: the authority signs for itself. */
  | { kind: 'self_signed' }
  /** Another authority of the firewall. */
  | { kind: 'authority'; name: string }
  /** An issuer that is not in the list. */
  | { kind: 'unknown' }

/** A row of the list. */
export interface Authority {
  id: string
  /** The reference that certificates, issuers and revocation lists use. */
  refid: string
  name: string
  issuer: AuthorityIssuer
  /** Seconds since the epoch; null when the firewall gives none. */
  validTo: number | null
  /** A private key is stored on the firewall. The key itself is never read here. */
  hasKey: boolean
}

/** The fields of the edit drawer, and no others: see `editorSlice`. */
export interface AuthorityForm {
  descr: string
  serial: string
}

export interface AuthorityDetail {
  id: string
  form: AuthorityForm
  /** The name as saved, for messages. */
  name: string
  issuer: string
  validFrom: number | null
  validTo: number | null
  keyType: string
  digest: string
  /** Resources that use the authority: it cannot be removed while there are any. */
  usages: number
  /** Read from the certificate. Upstream does not save a change to it: see `set`. */
  ocspUri: string
  subject: SubjectForm
  /** The certificate, in PEM. */
  certificate: string
  /** A private key is stored on the firewall. The key itself is never read here. */
  hasKey: boolean
  /** openssl's account of the certificate; null when there is none. */
  info: string | null
}

/** How the firewall makes the authority. */
export type AuthorityMethod = 'internal' | 'existing' | 'ocsp'

/**
 * The fields of the create drawer. A method uses some of them, and `wireOf`
 * sends those: changing the method keeps what was typed in the others.
 *
 * `prv_payload` is a private key. It lives in the drawer's draft and goes to
 * the firewall. The store keeps nothing of it; `useFieldErrors` keeps a copy of the
 * draft as last submitted until the next submit or the drawer closes.
 */
export interface AuthorityNewForm extends IssuedForm {
  action: AuthorityMethod
  descr: string
  /** The certificate to import, in PEM. */
  crt_payload: string
  /** The private key to import, in PEM. */
  prv_payload: string
}

export interface AuthorityNewDetail {
  id: null
  form: AuthorityNewForm
  options: Record<'action' | 'key_type' | 'digest' | 'caref' | 'country', Option[]>
}

/** The methods, in the order the select shows them. */
export const authorityMethods: AuthorityMethod[] = ['internal', 'existing', 'ocsp']

const isMethod = (value: string): value is AuthorityMethod =>
  (authorityMethods as string[]).includes(value)

/** The fields that an authority made by the firewall has, whoever signs it. */
const issuedWire = (form: AuthorityNewForm) => ({
  action: form.action,
  descr: form.descr,
  key_type: form.key_type,
  digest: form.digest,
  caref: form.caref,
  lifetime: form.lifetime,
  country: form.country,
  state: form.state,
  city: form.city,
  organization: form.organization,
  organizationalunit: form.organizationalunit,
  email: form.email,
  commonname: form.commonname,
})

const internalWire = (form: AuthorityNewForm) => ({ ...issuedWire(form), ocsp_uri: form.ocsp_uri })

// An OCSP signing certificate has no OCSP address of its own.
const ocspWire = issuedWire

const existingWire = (form: AuthorityNewForm) => ({
  action: form.action,
  descr: form.descr,
  crt_payload: form.crt_payload,
  prv_payload: form.prv_payload,
})

/** The fields of the chosen method, and no others. */
export function wireOf(form: AuthorityNewForm): Record<string, string> {
  switch (form.action) {
    case 'internal':
      return internalWire(form)
    case 'ocsp':
      return ocspWire(form)
    case 'existing':
      return existingWire(form)
  }
}

/**
 * `add`, `set` and `del` make or drop a key and then wait for the firewall to
 * refresh its trust store: a long RSA key can take longer than the default. A
 * request that gave up may still have happened, so the wait is generous.
 */
const SLOW = { timeout: 120_000 }

/**
 * Authorities (OPNsense\Trust\Api\CaController). Creating, saving and removing
 * one takes effect at once: the firewall refreshes its trust store itself.
 */
export const useAuthoritiesStore = defineStore('settings/authorities', () => {
  const list = listSlice<Authority>({
    loadFailed: msg('settings.certificates.authorities.errors.load'),
    async fetch() {
      const { rows } = AuthoritySearchSchema.parse(await postSearch('/trust/ca/search'))
      const names = new Map(rows.filter((row) => row.refid).map((row) => [row.refid, row.descr]))
      return rows.map((row): Authority => {
        const issuerName = names.get(row.caref)
        return {
          id: row.uuid,
          refid: row.refid,
          name: row.descr,
          issuer: !row.caref
            ? { kind: 'self_signed' }
            : issuerName === undefined
              ? { kind: 'unknown' }
              : { kind: 'authority', name: issuerName },
          validTo: epochOf(row.valid_to),
          hasKey: row.has_key,
        }
      })
    },
  })

  const editor = editorSlice<AuthorityForm, AuthorityDetail>({
    errors: {
      load: msg('settings.certificates.authorities.errors.load_one'),
      save: msg('settings.certificates.authorities.errors.save'),
      rejected: msg('settings.certificates.authorities.errors.rejected'),
    },
    notify: {
      created: 'settings.certificates.authorities.notify.created',
      saved: 'settings.certificates.authorities.notify.saved',
    },
    prefix: 'ca',
    async read(id) {
      if (!id) throw new Error('An authority is opened by its id.')
      const [item, dump] = await Promise.all([
        getJson('/trust/ca/get/{uuid}', { uuid: id }),
        // The rest of the drawer does not depend on it.
        getJson('/trust/ca/raw_dump/{uuid}', { uuid: id })
          .then((answer) => CertificateDumpSchema.parse(answer))
          .catch(() => null),
      ])
      const { ca } = AuthorityItemSchema.parse(item)
      const issuer = labelOf(ca.caref)
      return {
        id,
        form: { descr: ca.descr, serial: ca.serial },
        name: ca.descr,
        issuer: issuer,
        validFrom: epochOf(ca.valid_from),
        validTo: epochOf(ca.valid_to),
        keyType: labelOf(ca.key_type),
        digest: labelOf(ca.digest),
        usages: Number(ca.refcount) || 0,
        ocspUri: ca.ocsp_uri,
        subject: subjectOf(ca),
        certificate: ca.crt_payload,
        hasKey: ca.has_key,
        info: dump && !Array.isArray(dump) && dump.stdout?.trim() ? dump.stdout : null,
      }
    },
    // Upstream saves the description and the serial only. The OCSP address of an
    // existing authority is read from its certificate and is not stored, so the
    // drawer does not offer to change it.
    //
    // `set` creates what it does not know (an upsert), and a new record is an
    // internal authority: if another session removed this one meanwhile, a bare
    // save would make a self-signed CA. With `action: 'existing'` upstream checks
    // the certificate that the record loaded with, and refuses when there is none.
    // The serial is sent only when changed: the firewall raises it with every
    // certificate it issues, and an unchanged copy would roll it back.
    write: ({ id, form: saved }, form) =>
      postJson(
        '/trust/ca/set/{uuid}',
        {
          ca: {
            action: 'existing',
            descr: form.descr,
            ...(form.serial !== saved.serial && { serial: form.serial }),
          },
        },
        { uuid: id },
        SLOW
      ),
    describe: (form) => form.descr,
    onSaved: () => list.load(),
  })

  const creator = editorSlice<AuthorityNewForm, AuthorityNewDetail>({
    errors: {
      load: msg('settings.certificates.authorities.errors.load_options'),
      save: msg('settings.certificates.authorities.errors.create'),
      rejected: msg('settings.certificates.authorities.errors.rejected'),
    },
    notify: {
      created: 'settings.certificates.authorities.notify.created',
      saved: 'settings.certificates.authorities.notify.saved',
    },
    prefix: 'ca',
    async read() {
      const { ca } = AuthorityItemSchema.parse(await getJson('/trust/ca/get'))
      const action = selectedOf(ca.action ?? {})
      const options = {
        // The labels are the firewall's; the order and the choice are the drawer's.
        action: optionsFrom(ca.action).filter(({ value }) => isMethod(value)),
        key_type: optionsFrom(ca.key_type),
        digest: optionsFrom(ca.digest),
        caref: optionsFrom(ca.caref),
        country: optionsFrom(ca.country),
      }
      options.action.sort(
        (a, b) =>
          authorityMethods.indexOf(a.value as AuthorityMethod) -
          authorityMethods.indexOf(b.value as AuthorityMethod)
      )
      return {
        id: null,
        options,
        form: {
          action: isMethod(action) ? action : 'internal',
          descr: ca.descr,
          key_type: selectedOf(ca.key_type ?? {}),
          digest: selectedOf(ca.digest ?? {}),
          caref: selectedOf(ca.caref ?? {}),
          lifetime: ca.lifetime,
          country: selectedOf(ca.country ?? {}),
          state: ca.state,
          city: ca.city,
          organization: ca.organization,
          organizationalunit: ca.organizationalunit,
          email: ca.email,
          commonname: ca.commonname,
          ocsp_uri: ca.ocsp_uri,
          crt_payload: '',
          prv_payload: '',
        },
      }
    },
    write: (_, form) => postJson('/trust/ca/add', { ca: wireOf(form) }, undefined, SLOW),
    describe: (form) => form.descr,
    onSaved: () => list.load(),
  })

  /** `name` is for the messages. */
  const removal = actionSlice<[id: string, name: string]>({
    failed: (_, name) => msg('settings.certificates.authorities.errors.remove', { name }),
    done: (_, name) => msg('settings.certificates.authorities.notify.removed', { name }),
    async run(uuid) {
      const { result } = SaveResultSchema.parse(
        await postJson('/trust/ca/del/{uuids}', {}, { uuids: uuid }, SLOW)
      )
      // Refused, and the answer gives no reason.
      if (result !== 'deleted') return []
      await list.load()
    },
  })

  /**
   * Saves the certificate or the private key of an authority as a file. `name`
   * is for the file and the messages. The private key goes straight from the
   * answer to the file: nothing of it is kept.
   */
  const download = actionSlice<[id: string, type: 'crt' | 'prv', name: string]>({
    key: (_, type) => type,
    failed: (_, type, name) =>
      type === 'crt'
        ? msg('settings.certificates.authorities.errors.download_certificate', { name })
        : msg('settings.certificates.authorities.errors.download_key', { name }),
    failure: downloadFailure,
    async run(uuid, type, name) {
      const result = GeneratedFileSchema.parse(
        await postJson('/trust/ca/generate_file/{uuid}/{type}', {}, { uuid, type })
      )
      if (result.status !== 'ok') return result.error ? [text(result.error)] : []
      saveText(result.payload ?? '', `${result.descr || name}_${type}.pem`)
    },
  })

  /**
   * What choosing an issuer fills in. Nothing when the firewall does not know it,
   * or cannot be asked: the form is as usable without.
   */
  async function issuerSubject(caref: string): Promise<IssuerPrefill> {
    if (!caref) return {}
    try {
      const subject = IssuerSubjectSchema.parse(
        await getJson('/trust/ca/ca_info/{caref}', { caref })
      )
      return issuerPrefillOf(subject)
    } catch {
      return {}
    }
  }

  return { list, editor, creator, removal, download, issuerSubject }
})
