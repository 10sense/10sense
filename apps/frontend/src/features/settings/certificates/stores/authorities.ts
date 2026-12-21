import { defineStore } from 'pinia'
import { msg, text } from '@shared/i18n/message'
import { SaveResultSchema, type OptionList } from '@shared/zod/common.dto'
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
import type { ModelValuesOf } from '@/lib/modelSchema'
import { schemaFields } from '@/lib/modelSchema'
import { actionSlice, listSlice, modelCheck, modelEditorSlice } from '@/store/slices'
import { authorityModel, newAuthorityModel } from '../models'
import { epochOf, isNode, issuerPrefillOf, onlyMethods, type IssuerPrefill } from './subject'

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

/** A new authority's form, as the drawer holds it. */
export type AuthorityNewForm = ModelValuesOf<typeof newAuthorityModel>

/** How the firewall makes the authority. */
export type AuthorityMethod = 'internal' | 'existing' | 'ocsp'

/** The methods, in the order the select shows them. */
export const authorityMethods: AuthorityMethod[] = ['internal', 'existing', 'ocsp']

const isMethod = (value: unknown): value is AuthorityMethod =>
  (authorityMethods as unknown[]).includes(value)

/** The fields that an authority made by the firewall has, whoever signs it. */
const issuedWire = (form: Record<string, unknown>) =>
  pick(form, [
    'action',
    'descr',
    'key_type',
    'digest',
    'caref',
    'lifetime',
    'country',
    'state',
    'city',
    'organization',
    'organizationalunit',
    'email',
    'commonname',
  ])

/** The fields of the chosen method, and no others. */
export function wireOf(form: Record<string, unknown>): Record<string, string> {
  switch (form.action) {
    case 'internal':
      return { ...issuedWire(form), ...pick(form, ['ocsp_uri']) }
    // An OCSP signing certificate has no OCSP address of its own.
    case 'ocsp':
      return issuedWire(form)
    default:
      return pick(form, ['action', 'descr', 'crt_payload', 'prv_payload'])
  }
}

function pick(form: Record<string, unknown>, keys: string[]): Record<string, string> {
  return Object.fromEntries(keys.map((key) => [key, String(form[key] ?? '')]))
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

  const check = modelCheck({ module: 'trust', controller: 'ca', path: 'ca' })

  const editor = modelEditorSlice({
    fields: schemaFields(authorityModel),
    node: 'ca',
    async get(id) {
      if (!id) throw new Error('An authority is opened by its id.')
      const [item, dump] = await Promise.all([
        getJson('/trust/ca/get/{uuid}', { uuid: id }),
        // The rest of the drawer does not depend on it.
        getJson('/trust/ca/raw_dump/{uuid}', { uuid: id })
          .then((answer) => CertificateDumpSchema.parse(answer))
          .catch(() => null),
      ])
      const { ca } = AuthorityItemSchema.parse(item)
      return {
        ca: {
          ...ca,
          has_key: ca.has_key ? '1' : '',
          info: dump && !Array.isArray(dump) && dump.stdout?.trim() ? dump.stdout : '',
        },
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
    set: (id, _, form, saved) =>
      postJson(
        '/trust/ca/set/{uuid}',
        {
          ca: {
            action: 'existing',
            descr: form.descr,
            ...(form.serial !== saved?.serial && { serial: form.serial }),
          },
        },
        { uuid: id! },
        SLOW
      ),
    verify: (id, body) => check(id, { ca: { action: 'existing', ...(body.ca as object) } }),
    errors: {
      load: msg('settings.certificates.authorities.errors.load_one'),
      save: msg('settings.certificates.authorities.errors.save'),
      rejected: msg('settings.certificates.authorities.errors.rejected'),
    },
    notify: {
      created: 'settings.certificates.authorities.notify.created',
      saved: 'settings.certificates.authorities.notify.saved',
    },
    describe: (form) => String(form.descr),
    onSaved: () => list.load(),
  })

  const creator = modelEditorSlice({
    fields: schemaFields(newAuthorityModel),
    node: 'ca',
    async get() {
      const answer = (await getJson('/trust/ca/get')) as { ca?: { action?: OptionList } }
      // An empty answer is a failed load, not a record with nothing in it.
      if (!isNode(answer.ca)) throw new Error('The firewall gave no authority to start from.')
      return { ca: { ...answer.ca, action: onlyMethods(answer.ca.action, authorityMethods) } }
    },
    initial: (form) => ({ ...form, action: isMethod(form.action) ? form.action : 'internal' }),
    set: (_id, body, form) => postJson('/trust/ca/add', { ca: wireOf(form) }, undefined, SLOW),
    // The key is not sent for the check: it is for the save.
    verify: (_id, body) => {
      const wire = wireOf(body.ca as Record<string, unknown>)
      delete wire.prv_payload
      return check(null, { ca: wire })
    },
    errors: {
      load: msg('settings.certificates.authorities.errors.load_options'),
      save: msg('settings.certificates.authorities.errors.create'),
      rejected: msg('settings.certificates.authorities.errors.rejected'),
    },
    notify: {
      created: 'settings.certificates.authorities.notify.created',
      saved: 'settings.certificates.authorities.notify.saved',
    },
    describe: (form) => String(form.descr),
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
