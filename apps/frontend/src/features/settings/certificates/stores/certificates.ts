import { defineStore } from 'pinia'
import { msg, text } from '@shared/i18n/message'
import { SaveResultSchema, type OptionList } from '@shared/zod/common.dto'
import {
  CertificateAddSchema,
  CertificateFileSchema,
  CertificateIssuersSchema,
  CertificateItemSchema,
  CertificateSearchSchema,
} from '@shared/zod/settings/certificates/certificates.dto'
import {
  CertificateDumpSchema,
  IssuerSubjectSchema,
} from '@shared/zod/settings/certificates/shared.dto'
import { getJson, postJson, postSearch } from '@/lib/api'
import { bus } from '@/lib/bus'
import { downloadFailure, saveBase64, saveText } from '@/lib/download'
import type { ModelValues } from '@/lib/modelForm'
import { schemaFields } from '@/lib/modelSchema'
import { actionSlice, listSlice, modelCheck, modelEditorSlice } from '@/store/slices'
import { certificateModel, newCertificateModel } from '../models'
import {
  certificateMethods,
  createWire,
  descriptionWire,
  type CertificateNewForm,
} from './certificateWire'
import { epochOf, isNode, issuerPrefillOf, onlyMethods, type IssuerPrefill } from './subject'

/** What the issuer column says about a row. */
export type CertificateIssuer =
  /** No issuer: the certificate signs for itself, or comes from outside. */
  | { kind: 'self_signed' }
  /** An authority of the firewall. */
  | { kind: 'authority'; name: string }
  /** An issuer that is not in the list. */
  | { kind: 'unknown' }

/** A row of the list. */
export interface Certificate {
  id: string
  name: string
  issuer: CertificateIssuer
  /** Seconds since the epoch; null when the firewall gives none. */
  validTo: number | null
}

const isMethod = (value: unknown): value is string =>
  (certificateMethods as unknown[]).includes(value)

/**
 * `add`, `set`, `del` and a reissue make or drop a key and then wait for the
 * firewall to refresh its trust store: a long RSA key can take longer than the
 * default. A request that gave up may still have happened, so the wait is
 * generous.
 */
const SLOW = { timeout: 120_000 }

/** The files that a certificate drawer saves. */
export type CertificateFile = 'crt' | 'csr' | 'prv' | 'pkcs12'

/** What the record holds, not what was edited: only the description can be. */
const recordOf = (saved: ModelValues | undefined) => ({
  hasCertificate: String(saved?.crt_payload).trim() !== '',
  certType: String(saved?.cert_type),
})

/**
 * Certificates (OPNsense\Trust\Api\CertController). Creating, saving, reissuing
 * and removing one takes effect at once: the firewall refreshes its trust store
 * itself.
 */
export const useCertificatesStore = defineStore('settings/certificates', () => {
  const list = listSlice<Certificate>({
    loadFailed: msg('settings.certificates.certificates.errors.load'),
    async fetch() {
      const [{ rows }, issuers] = await Promise.all([
        postSearch('/trust/cert/search').then((answer) => CertificateSearchSchema.parse(answer)),
        // Only for the issuer's name: the rows are as usable without.
        getJson('/trust/cert/ca_list')
          .then((answer) => CertificateIssuersSchema.parse(answer).rows)
          .catch(() => []),
      ])
      const names = new Map(issuers.map((issuer) => [issuer.caref, issuer.descr]))
      return rows.map((row): Certificate => {
        const issuerName = names.get(row.caref)
        return {
          id: row.uuid,
          name: row.descr,
          issuer: !row.caref
            ? { kind: 'self_signed' }
            : issuerName === undefined
              ? { kind: 'unknown' }
              : { kind: 'authority', name: issuerName },
          validTo: epochOf(row.valid_to),
        }
      })
    },
  })

  const check = modelCheck({ module: 'trust', controller: 'cert', path: 'cert' })

  const editor = modelEditorSlice({
    fields: schemaFields(certificateModel),
    node: 'cert',
    async get(id) {
      if (!id) throw new Error('A certificate is opened by its id.')
      const [item, dump] = await Promise.all([
        getJson('/trust/cert/get/{uuid}', { uuid: id }),
        // The rest of the drawer does not depend on it.
        getJson('/trust/cert/raw_dump/{uuid}', { uuid: id })
          .then((answer) => CertificateDumpSchema.parse(answer))
          .catch(() => null),
      ])
      const { cert } = CertificateItemSchema.parse(item)
      return {
        cert: {
          ...cert,
          has_key: cert.has_key ? '1' : '',
          key_encrypted: cert.key_encrypted ? '1' : '',
          info: dump && !Array.isArray(dump) && dump.stdout?.trim() ? dump.stdout : '',
        },
      }
    },
    // What a save of the description may post is decided in `descriptionWire`.
    async set(id, _, form, saved) {
      // Its id is a hash, not a uuid: kept outside the configuration, upstream never writes it.
      // Upstream answers as if it had saved, and writes nothing.
      if (!id!.includes('-')) return { result: 'failed' }
      const record = recordOf(saved)
      // `manual` does not notice a record that has vanished, and `set` would
      // create it: look first. (A short window remains. `import` needs no look.)
      if (!record.hasCertificate) {
        const found = await getJson('/trust/cert/get/{uuid}', { uuid: id! })
        if (!CertificateItemSchema.safeParse(found).success) return { result: 'failed' }
      }
      return postJson(
        '/trust/cert/set/{uuid}',
        { cert: descriptionWire(record, String(form.descr)) },
        { uuid: id! },
        SLOW
      )
    },
    // What `set` would post: the record's own purpose, which the form does not edit, is
    // what the firewall checks, and a blank one is replaced as it is when saving.
    verify: (id, body, saved) =>
      check(id, {
        cert: descriptionWire(recordOf(saved), String((body.cert as { descr?: string }).descr)),
      }),
    errors: {
      load: msg('settings.certificates.certificates.errors.load_one'),
      save: msg('settings.certificates.certificates.errors.save'),
      rejected: msg('settings.certificates.certificates.errors.rejected'),
    },
    notify: {
      created: 'settings.certificates.certificates.notify.created',
      saved: 'settings.certificates.certificates.notify.saved',
    },
    describe: (form) => String(form.descr),
    onSaved: () => list.load(),
  })

  const creator = modelEditorSlice({
    fields: schemaFields(newCertificateModel),
    node: 'cert',
    async get() {
      const answer = (await getJson('/trust/cert/get')) as { cert?: { action?: OptionList } }
      // An empty answer is a failed load, not a record with nothing in it.
      if (!isNode(answer.cert)) throw new Error('The firewall gave no certificate to start from.')
      return {
        cert: { ...answer.cert, action: onlyMethods(answer.cert.action, certificateMethods) },
      }
    },
    initial: (form) => ({ ...form, action: isMethod(form.action) ? form.action : 'internal' }),
    /**
     * With the key kept off the firewall, `add` answers with it, once. It goes
     * from the answer to a file here and is not returned, so the editor, the
     * notifications and the store never see it. If the file cannot be saved the
     * certificate exists all the same: the user is told so, and the save is not a
     * failure.
     */
    async set(_id, _body, form) {
      const wire = createWire(form as CertificateNewForm)
      const name = String(form.descr)
      const { private_key, ...answer } = CertificateAddSchema.parse(
        await postJson('/trust/cert/add', { cert: wire }, undefined, SLOW)
      )
      if (private_key) {
        try {
          saveText(private_key, `${name}_prv.pem`)
        } catch {
          bus.emit('notify', {
            severity: 'danger',
            // Alone: a cause such as "check the connection" would be false.
            message: msg('settings.certificates.certificates.errors.key_not_saved', { name }),
          })
        }
      }
      return answer
    },
    // The key is not sent for the check: it is for the save.
    verify: (_id, body) => {
      const wire = createWire(body.cert as CertificateNewForm)
      delete wire.prv_payload
      return check(null, { cert: wire })
    },
    errors: {
      load: msg('settings.certificates.certificates.errors.load_options'),
      save: msg('settings.certificates.certificates.errors.create'),
      rejected: msg('settings.certificates.certificates.errors.rejected'),
    },
    notify: {
      created: 'settings.certificates.certificates.notify.created',
      saved: 'settings.certificates.certificates.notify.saved',
    },
    describe: (form) => String(form.descr),
    onSaved: () => list.load(),
  })

  /** `name` is for the messages. */
  const removal = actionSlice<[id: string, name: string]>({
    failed: (_, name) => msg('settings.certificates.certificates.errors.remove', { name }),
    done: (_, name) => msg('settings.certificates.certificates.notify.removed', { name }),
    async run(uuid) {
      const { result } = SaveResultSchema.parse(
        await postJson('/trust/cert/del/{uuids}', {}, { uuids: uuid }, SLOW)
      )
      // Refused, and the answer gives no reason.
      if (result !== 'deleted') return []
      await list.load()
    },
  })

  /**
   * Reissues a certificate with the values of its offer (`reissueOffer`).
   * `name` is for the messages.
   */
  const reissue = actionSlice<[id: string, name: string, wire: Record<string, string>]>({
    failed: (_, name) => msg('settings.certificates.certificates.errors.reissue', { name }),
    done: (_, name) => msg('settings.certificates.certificates.notify.reissued', { name }),
    async run(uuid, _, wire) {
      const { result, validations } = SaveResultSchema.parse(
        await postJson('/trust/cert/set/{uuid}', { cert: wire }, { uuid }, SLOW)
      )
      if (result !== 'saved') {
        return Object.values(validations ?? {})
          .flat()
          .map(text)
      }
      await list.load()
    },
  })

  /**
   * Saves a file of a certificate. `name` is for the file and the messages. The
   * private key goes straight from the answer to the file: nothing of it is
   * kept. `password` protects a PKCS #12 archive, and is not kept either.
   */
  const download = actionSlice<
    [id: string, type: CertificateFile, name: string, password?: string]
  >({
    key: (_, type) => type,
    failed: (_, type, name) =>
      msg(`settings.certificates.certificates.errors.download_${type}`, { name }),
    failure: downloadFailure,
    async run(uuid, type, name, password) {
      const result = CertificateFileSchema.parse(
        await postJson(
          '/trust/cert/generate_file/{uuid}/{type}',
          type === 'pkcs12' && password ? { password } : {},
          { uuid, type }
        )
      )
      if (result.status !== 'ok') return result.error ? [text(result.error)] : []
      const base = result.descr || name
      if (type === 'pkcs12') saveBase64(result.payload_b64 ?? '', `${base}_cert.p12`)
      else saveText(result.payload ?? '', `${base}_${type}.pem`)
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
        await getJson('/trust/cert/ca_info/{caref}', { caref })
      )
      return issuerPrefillOf(subject)
    } catch {
      return {}
    }
  }

  return { list, editor, creator, removal, reissue, download, issuerSubject }
})
