import { defineStore } from 'pinia'
import { msg, text } from '@shared/i18n/message'
import { SaveResultSchema, selectedOf, type Option } from '@shared/zod/common.dto'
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
import { actionSlice, editorSlice, listSlice } from '@/store/slices'
import {
  certificateMethods,
  createWire,
  descriptionWire,
  reissueOffer,
  type CertificateMethod,
  type CertificateNewForm,
  type ReissueOffer,
} from './certificateWire'
import {
  epochOf,
  isSubjectComplete,
  issuerPrefillOf,
  labelOf,
  optionsFrom,
  subjectOf,
  type IssuerPrefill,
  type SubjectForm,
} from './subject'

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

/** The fields of the edit drawer, and no others: see `editorSlice`. */
export interface CertificateForm {
  descr: string
}

export interface CertificateDetail {
  id: string
  form: CertificateForm
  /** The name as saved, for messages. */
  name: string
  /** The issuer's name; '' when self-signed. */
  issuer: string
  validFrom: number | null
  validTo: number | null
  /** The purpose's label; '' when the firewall found none. */
  certType: string
  /** The purpose, as the firewall names it; '' when it found none. */
  purpose: string
  hasCertificate: boolean
  /** Something other than a user refers to it: it cannot be removed. */
  inUse: boolean
  subject: SubjectForm
  /** The alternative names, a line each. */
  altNames: { dns: string; ip: string; uri: string; email: string }
  /** The certificate, in PEM; '' for a pending request. */
  certificate: string
  /** A private key is stored on the firewall. The key itself is never read here. */
  hasKey: boolean
  /** Its id is a hash, not a uuid: kept outside the configuration, upstream never writes it. */
  external: boolean
  hasRequest: boolean
  /** openssl's account of the certificate or request; null when there is none. */
  info: string | null
  reissue: ReissueOffer
}

export interface CertificateNewDetail {
  id: null
  form: CertificateNewForm
  options: Record<
    'action' | 'cert_type' | 'private_key_location' | 'key_type' | 'digest' | 'caref' | 'country',
    Option[]
  >
}

const isMethod = (value: string): value is CertificateMethod =>
  (certificateMethods as string[]).includes(value)

/**
 * `add`, `set`, `del` and a reissue make or drop a key and then wait for the
 * firewall to refresh its trust store: a long RSA key can take longer than the
 * default. A request that gave up may still have happened, so the wait is
 * generous.
 */
const SLOW = { timeout: 120_000 }

const DAY = 86_400

/** Whole days between two dates; null when either is missing. */
function daysBetween(from: number | null, to: number | null): number | null {
  if (from === null || to === null || to <= from) return null
  return Math.ceil((to - from) / DAY)
}

/** The files that a certificate drawer saves. */
export type CertificateFile = 'crt' | 'csr' | 'prv' | 'pkcs12'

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

  const editor = editorSlice<CertificateForm, CertificateDetail>({
    errors: {
      load: msg('settings.certificates.certificates.errors.load_one'),
      save: msg('settings.certificates.certificates.errors.save'),
      rejected: msg('settings.certificates.certificates.errors.rejected'),
    },
    notify: {
      created: 'settings.certificates.certificates.notify.created',
      saved: 'settings.certificates.certificates.notify.saved',
    },
    prefix: 'cert',
    async read(id) {
      if (!id) throw new Error('A certificate is opened by its id.')
      const [item, dump] = await Promise.all([
        getJson('/trust/cert/get/{uuid}', { uuid: id }),
        // The rest of the drawer does not depend on it.
        getJson('/trust/cert/raw_dump/{uuid}', { uuid: id })
          .then((answer) => CertificateDumpSchema.parse(answer))
          .catch(() => null),
      ])
      const { cert } = CertificateItemSchema.parse(item)
      const subject = subjectOf(cert)
      const validFrom = epochOf(cert.valid_from)
      const validTo = epochOf(cert.valid_to)
      const hasCertificate = cert.crt_payload.trim() !== ''
      const caref = selectedOf(cert.caref ?? {})
      const purpose = selectedOf(cert.cert_type ?? {})
      return {
        id,
        form: { descr: cert.descr },
        name: cert.descr,
        issuer: caref ? labelOf(cert.caref) : '',
        validFrom,
        validTo,
        certType: labelOf(cert.cert_type),
        purpose,
        hasCertificate,
        inUse: cert.in_use === '1',
        subject,
        altNames: {
          dns: cert.altnames_dns,
          ip: cert.altnames_ip,
          uri: cert.altnames_uri,
          email: cert.altnames_email,
        },
        certificate: cert.crt_payload,
        hasKey: cert.has_key,
        external: !id.includes('-'),
        hasRequest: cert.csr_payload.trim() !== '',
        info: dump && !Array.isArray(dump) && dump.stdout?.trim() ? dump.stdout : null,
        reissue: reissueOffer({
          hasCertificate,
          hasKey: cert.has_key,
          issuer: caref,
          certType: purpose,
          digest: selectedOf(cert.digest ?? {}),
          country: subject.country,
          keyEncrypted: cert.key_encrypted,
          subjectComplete: isSubjectComplete(cert.name),
          lifetimeDays: daysBetween(validFrom, validTo),
          defaultLifetime: cert.lifetime,
        }),
      }
    },
    // What a save of the description may post is decided in `descriptionWire`.
    async write({ id, hasCertificate, purpose, external }, form) {
      // Upstream answers as if it had saved, and writes nothing.
      if (external) return { result: 'failed' }
      // `manual` does not notice a record that has vanished, and `set` would
      // create it: look first. (A short window remains. `import` needs no look.)
      if (!hasCertificate) {
        const found = await getJson('/trust/cert/get/{uuid}', { uuid: id })
        if (!CertificateItemSchema.safeParse(found).success) return { result: 'failed' }
      }
      return postJson(
        '/trust/cert/set/{uuid}',
        { cert: descriptionWire({ hasCertificate, certType: purpose }, form.descr) },
        { uuid: id },
        SLOW
      )
    },
    describe: (form) => form.descr,
    onSaved: () => list.load(),
  })

  const creator = editorSlice<CertificateNewForm, CertificateNewDetail>({
    errors: {
      load: msg('settings.certificates.certificates.errors.load_options'),
      save: msg('settings.certificates.certificates.errors.create'),
      rejected: msg('settings.certificates.certificates.errors.rejected'),
    },
    notify: {
      created: 'settings.certificates.certificates.notify.created',
      saved: 'settings.certificates.certificates.notify.saved',
    },
    prefix: 'cert',
    async read() {
      const { cert } = CertificateItemSchema.parse(await getJson('/trust/cert/get'))
      const action = selectedOf(cert.action ?? {})
      const options = {
        // The labels are the firewall's; the order and the choice are the drawer's.
        action: optionsFrom(cert.action).filter(({ value }) => isMethod(value)),
        cert_type: optionsFrom(cert.cert_type),
        private_key_location: optionsFrom(cert.private_key_location),
        key_type: optionsFrom(cert.key_type),
        digest: optionsFrom(cert.digest),
        caref: optionsFrom(cert.caref),
        country: optionsFrom(cert.country),
      }
      options.action.sort(
        (a, b) =>
          certificateMethods.indexOf(a.value as CertificateMethod) -
          certificateMethods.indexOf(b.value as CertificateMethod)
      )
      return {
        id: null,
        options,
        form: {
          action: isMethod(action) ? action : 'internal',
          descr: cert.descr,
          cert_type: selectedOf(cert.cert_type ?? {}),
          private_key_location: selectedOf(cert.private_key_location ?? {}),
          key_type: selectedOf(cert.key_type ?? {}),
          digest: selectedOf(cert.digest ?? {}),
          caref: selectedOf(cert.caref ?? {}),
          lifetime: cert.lifetime,
          country: selectedOf(cert.country ?? {}),
          state: cert.state,
          city: cert.city,
          organization: cert.organization,
          organizationalunit: cert.organizationalunit,
          email: cert.email,
          commonname: cert.commonname,
          ocsp_uri: cert.ocsp_uri,
          altnames_dns: cert.altnames_dns,
          altnames_ip: cert.altnames_ip,
          altnames_uri: cert.altnames_uri,
          altnames_email: cert.altnames_email,
          crt_payload: '',
          csr_payload: '',
          prv_payload: '',
        },
      }
    },
    /**
     * With the key kept off the firewall, `add` answers with it, once. It goes
     * from the answer to a file here and is not returned, so the editor, the
     * notifications and the store never see it. If the file cannot be saved the
     * certificate exists all the same: the user is told so, and the save is not a
     * failure.
     */
    async write(_, form) {
      const { private_key, ...answer } = CertificateAddSchema.parse(
        await postJson('/trust/cert/add', { cert: createWire(form) }, undefined, SLOW)
      )
      if (private_key) {
        try {
          saveText(private_key, `${form.descr}_prv.pem`)
        } catch {
          bus.emit('notify', {
            severity: 'danger',
            // Alone: a cause such as "check the connection" would be false.
            message: msg('settings.certificates.certificates.errors.key_not_saved', {
              name: form.descr,
            }),
          })
        }
      }
      return answer
    },
    describe: (form) => form.descr,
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
