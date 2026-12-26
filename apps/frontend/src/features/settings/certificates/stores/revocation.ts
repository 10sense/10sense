import { defineStore } from 'pinia'
import i18next, { type ParseKeys } from 'i18next'
import { msg } from '@shared/i18n/message'
import type { Option } from '@shared/zod/common.dto'
import {
  CrlItemSchema,
  CrlSearchSchema,
  CrlStatusSchema,
  OcspIndexSchema,
} from '@shared/zod/settings/certificates/revocation.dto'
import { CertificateDumpSchema } from '@shared/zod/settings/certificates/shared.dto'
import { getJson, postJson } from '@/lib/api'
import { failure } from '@/lib/apiErrors'
import { downloadFailure, saveText } from '@/lib/download'
import { actionSlice, editorSlice, listSlice } from '@/store/slices'
import { useAuthoritiesStore } from './authorities'
import { revokedCounts } from './revokedCounts'

/**
 * The reasons for revoking, by the code that upstream stores and sends
 * (RFC 5280 CRLReason, 0 to 6), named as the catalog names them.
 */
export const revocationReasons = [
  ['0', 'unspecified'],
  ['1', 'key_compromise'],
  ['2', 'ca_compromise'],
  ['3', 'affiliation_changed'],
  ['4', 'superseded'],
  ['5', 'cessation_of_operation'],
  ['6', 'certificate_hold'],
] as const

/** A code of `revocationReasons`, or '' for a certificate that is not revoked. */
export type RevocationReason = (typeof revocationReasons)[number][0] | ''

/** A row of the list: one authority. */
export interface Revocation {
  /** The reference of the authority, which the revocation endpoints take. */
  id: string
  name: string
  /** The authority has a revocation list. */
  hasList: boolean
  /**
   * The firewall holds a private key for it: only then can it sign a list.
   * Undefined if that is not known, which must not pass for "no": without a key a
   * save imports a list, and that deletes the revoked certificates.
   */
  hasKey: boolean | undefined
}

export type RevocationMethod = 'internal' | 'existing'

/** The fields of the drawer, and no others: see `editorSlice`. */
export interface RevocationForm {
  method: RevocationMethod
  descr: string
  /** The number of the list; the firewall raises it by one on every save. */
  serial: string
  /** Days. */
  lifetime: string
  /** The PEM of an imported list. */
  text: string
  /**
   * The reason by certificate, '' for one that is not revoked. Replace it to
   * change it: the draft is a shallow copy.
   */
  reasons: Record<string, RevocationReason>
}

export interface RevocationCertificate {
  id: string
  /** Its description; the identifier when it has none. */
  name: string
}

export interface RevocationDetail {
  id: string
  form: RevocationForm
  /** The authority's certificates and the ones in its list, in the firewall's order. */
  certificates: RevocationCertificate[]
  /** The methods the firewall offers, with its own labels. */
  methods: Option[]
  hasList: boolean
  /** openssl's account of the list; null when there is none. */
  info: string | null
}

/** What upstream's get says about one authority's list, normalized. */
interface ListAnswer {
  method: RevocationMethod
  descr: string
  serial: string
  lifetime: string
  text: string | undefined
  methods: Option[]
  certificates: RevocationCertificate[]
  /** Not in the map: not revoked. */
  revoked: Map<string, RevocationReason>
}

const isSelected = (selected: string | number | boolean) =>
  selected === '1' || selected === 1 || selected === true

/**
 * Upstream's get gives one option list per reason, each holding every
 * certificate and marking those revoked for that reason (the page script of the
 * legacy dialog keeps the lists exclusive). A certificate that is selected in none
 * is not revoked, or revoked with a reason outside 0 to 6 (which only a hand-made
 * API call writes): the answer does not tell the two apart. The drawer says that a
 * save replaces the list, so that nothing is un-revoked unseen.
 */
function readList(answer: unknown): ListAnswer {
  const { crl } = CrlItemSchema.parse(answer)
  if (!crl) throw new Error('The authority is not known to the firewall.')
  const lists = [
    crl.revoked_reason_0,
    crl.revoked_reason_1,
    crl.revoked_reason_2,
    crl.revoked_reason_3,
    crl.revoked_reason_4,
    crl.revoked_reason_5,
    crl.revoked_reason_6,
  ]
  const names = new Map<string, string>()
  const revoked = new Map<string, RevocationReason>()
  lists.forEach((list, index) => {
    for (const [id, { value, selected }] of Object.entries(list)) {
      if (!names.has(id)) names.set(id, value)
      if (isSelected(selected) && !revoked.has(id)) revoked.set(id, revocationReasons[index]![0])
    }
  })
  const methods = Object.entries(crl.crlmethod)
    .filter(([value]) => value === 'internal' || value === 'existing')
    .map(([value, { value: label }]) => ({ value, label }))
  const chosen = Object.entries(crl.crlmethod).find(([, { selected }]) => isSelected(selected))
  return {
    method: chosen?.[0] === 'existing' ? 'existing' : 'internal',
    descr: crl.descr,
    serial: crl.serial,
    lifetime: crl.lifetime,
    text: crl.text,
    methods,
    certificates: [...names].map(([id, name]) => ({ id, name: name || id })),
    revoked,
  }
}

/** The form for what `get` says. */
function formOf(answer: ListAnswer): RevocationForm {
  return {
    method: answer.method,
    descr: answer.descr,
    serial: answer.serial,
    lifetime: answer.lifetime,
    text: answer.text ?? '',
    reasons: Object.fromEntries(
      answer.certificates.map(({ id }) => [id, answer.revoked.get(id) ?? ''])
    ),
  }
}

/**
 * Whether two forms hold the same list, as far as `set` overwrites it: its
 * settings, its text and the reason of every certificate.
 */
function isSameList(a: RevocationForm, b: RevocationForm): boolean {
  const reasons = (form: RevocationForm) =>
    Object.entries(form.reasons).sort(([x], [y]) => x.localeCompare(y))
  return (
    a.method === b.method &&
    a.descr === b.descr &&
    a.serial === b.serial &&
    a.lifetime === b.lifetime &&
    a.text === b.text &&
    JSON.stringify(reasons(a)) === JSON.stringify(reasons(b))
  )
}

/** The comma-separated certificates that upstream wants per reason. */
function wireLists(form: RevocationForm, certificates: RevocationCertificate[]) {
  return Object.fromEntries(
    revocationReasons.map(([code]) => [
      `revoked_reason_${code}`,
      certificates
        .filter(({ id }) => form.reasons[id] === code)
        .map(({ id }) => id)
        .join(','),
    ])
  )
}

/**
 * What `set` takes. The serial goes only when changed, as the firewall raises
 * it with every save and a copy that is out of date would roll the number back.
 * The lifetime always goes: upstream stores what it is sent, an absent one as
 * empty, also for an imported list that does not use it.
 */
export function wireOf(detail: RevocationDetail, form: RevocationForm) {
  const base = {
    crlmethod: form.method,
    descr: form.descr,
    lifetime: form.lifetime,
    ...(form.serial !== detail.form.serial && { serial: form.serial }),
  }
  return form.method === 'existing'
    ? { ...base, text: form.text }
    : { ...base, ...wireLists(form, detail.certificates) }
}

/** The form's fields that a validation of `set` can belong to; `crlmethod` is `method`. */
const fieldOf: Record<string, keyof RevocationForm> = {
  'crl.crlmethod': 'method',
  'crl.descr': 'descr',
  'crl.text': 'text',
  'crl.serial': 'serial',
  'crl.lifetime': 'lifetime',
}

/** A save that the store did not send: the sentence is the catalog's, shown as it is. */
const refused = (key: ParseKeys) => ({ result: 'failed', messages: [i18next.t(key)] })

/** Signing a list and telling the configuration daemon to publish it can take a while. */
const SLOW = { timeout: 60_000 }

/**
 * At most this many authorities are counted at a time: each count is a full
 * `get` of the authority's list.
 */
const COUNTS_AT_ONCE = 3

/**
 * Certificate revocation lists (OPNsense\Trust\Api\CrlController). Saving and
 * removing one takes effect at once: the firewall publishes it itself. Whether an
 * authority has a private key comes from the authorities store.
 */
/** Ends a load of the lists in the error of the authorities (`authorities.list.error`). */
class AuthoritiesNotLoaded extends Error {}

export const useRevocationStore = defineStore('settings/revocation', () => {
  const authorities = useAuthoritiesStore()

  const counts = revokedCounts({
    limit: COUNTS_AT_ONCE,
    loadFailed: msg('settings.certificates.revocation.errors.count'),
    async fetch(id) {
      const { revoked } = readList(await getJson('/trust/crl/get/{caref}', { caref: id }))
      return revoked.size
    },
  })

  const list = listSlice<Revocation>({
    loadFailed: msg('settings.certificates.revocation.errors.load'),
    // The authorities' own message says why.
    describeError: (error, what) =>
      (error instanceof AuthoritiesNotLoaded && authorities.list.error) || failure(error, what),
    async fetch() {
      const [search] = await Promise.all([
        getJson('/trust/crl/search').then((answer) => CrlSearchSchema.parse(answer)),
        // The one place that reads trust/ca/search; it knows which have a key.
        authorities.list.load(),
      ])
      if (authorities.list.error) throw new AuthoritiesNotLoaded()
      const keys = new Map(authorities.list.rows.map(({ refid, hasKey }) => [refid, hasKey]))
      const rows = search.rows.map(
        (row): Revocation => ({
          id: row.refid,
          name: row.descr,
          hasList: row.crl_descr !== undefined,
          // Also undefined when the authorities were asked for again meanwhile: the
          // load awaited here then ends without rows.
          hasKey: keys.get(row.refid),
        })
      )
      // The table does not wait for these, and an authority without a list has none.
      counts.request(rows.filter(({ hasList }) => hasList).map(({ id }) => id))
      return rows
    },
  })

  // TODO(live-validation): no live check yet, and `check` below stays client-side. `trust/crl`
  // is not an MVC model controller (it extends ApiControllerBase), so the plugin's
  // `model/validate` answers 404. To be addressed with the other non-MVC pages (privileges,
  // firmware settings, ...): they need a check endpoint of the plugin of their own, and then
  // a `verify` here. See plans/live-validation-form-tabs.md.
  const editor = editorSlice<RevocationForm, RevocationDetail>({
    errors: {
      load: msg('settings.certificates.revocation.errors.load_one'),
      save: msg('settings.certificates.revocation.errors.save'),
      rejected: msg('settings.certificates.revocation.errors.rejected'),
    },
    notify: {
      created: 'settings.certificates.revocation.notify.saved',
      saved: 'settings.certificates.revocation.notify.saved',
    },
    prefix: 'crl',
    async read(id) {
      if (!id) throw new Error('A revocation list is opened by the reference of its authority.')
      const answer = readList(await getJson('/trust/crl/get/{caref}', { caref: id }))
      // `text` is there only when the authority has a list.
      const hasList = answer.text !== undefined
      // The rest of the drawer does not depend on it.
      const info = hasList
        ? await getJson('/trust/crl/raw_dump/{caref}', { caref: id })
            .then((dump) => CertificateDumpSchema.parse(dump))
            .catch(() => null)
        : null
      return {
        id,
        form: formOf(answer),
        certificates: answer.certificates,
        methods: answer.methods,
        hasList,
        info: info && !Array.isArray(info) && info.stdout?.trim() ? info.stdout : null,
      }
    },
    check(form) {
      const errors: Record<string, string> = {}
      // Upstream checks neither: a lifetime that is no number fails after it has started.
      if (form.method !== 'internal') return errors
      if (form.serial.trim() !== '' && !/^\d+$/.test(form.serial.trim())) {
        errors.serial = i18next.t(
          'settings.certificates.revocation.fields.serial.validation.number'
        )
      }
      if (!/^[1-9]\d*$/.test(form.lifetime.trim())) {
        errors.lifetime = i18next.t(
          'settings.certificates.revocation.fields.lifetime.validation.number'
        )
      }
      return errors
    },
    mapErrors(errors) {
      return Object.fromEntries(
        Object.entries(errors).map(([field, message]) => [
          field === 'crlmethod' ? 'method' : field,
          message,
        ])
      )
    },
    async write(detail, form) {
      // `set` replaces the whole list, and sends an imported one if it is told so:
      // what the authority can do is decided here, not by what the drawer shows.
      const hasKey = list.rows.find(({ id }) => id === detail.id)?.hasKey
      if (hasKey === undefined)
        return refused('settings.certificates.revocation.errors.key_unknown')
      const sent: RevocationForm = { ...form, method: hasKey ? form.method : 'existing' }
      // A change made meanwhile would be replaced without a word: the serial rises
      // with every save, but the reasons can change without it. Upstream has no
      // closer lock than this second read.
      const current = formOf(
        readList(await getJson('/trust/crl/get/{caref}', { caref: detail.id }))
      )
      if (!isSameList(current, detail.form)) {
        return refused('settings.certificates.revocation.errors.changed')
      }
      const answer = CrlStatusSchema.parse(
        await postJson(
          '/trust/crl/set/{caref}',
          { crl: wireOf(detail, sent) },
          { caref: detail.id },
          SLOW
        )
      )
      if (answer.status === 'saved') return { result: 'saved' }
      // Upstream's `status` is `failed` for a list that was not made. The messages
      // of fields go to their fields; `crl.caref` is about the authority.
      const validations: Record<string, string> = {}
      const messages: string[] = []
      for (const [path, message] of Object.entries(answer.validations ?? {})) {
        const text = Array.isArray(message) ? message.join(' ') : message
        if (path in fieldOf) validations[path] = text
        else messages.push(text)
      }
      return { result: 'failed', validations, messages }
    },
    describe: (form) => form.descr,
    async onSaved({ id }) {
      // The new list changes the count, and the row if it had none. Asked for
      // first: the reload would start the count, and the refresh a second one.
      counts.refresh(id)
      await list.load()
    },
  })

  /** `name` is for the messages. */
  const removal = actionSlice<[id: string, name: string]>({
    failed: (_, name) => msg('settings.certificates.revocation.errors.remove', { name }),
    done: (_, name) => msg('settings.certificates.revocation.notify.removed', { name }),
    async run(id) {
      const { status } = CrlStatusSchema.parse(
        await postJson('/trust/crl/del/{caref}', {}, { caref: id }, SLOW)
      )
      if (status !== 'deleted') {
        // 'not found': it is gone already, and the table should say so.
        await list.load()
        return status === 'not found'
          ? [msg('settings.certificates.revocation.errors.not_found')]
          : []
      }
      counts.forget(id)
      await list.load()
    },
  })

  /** Saves the list as the firewall has it, or its OCSP index. `name` is for the file and the messages. */
  const download = actionSlice<[id: string, kind: 'crl' | 'ocsp', name: string]>({
    key: (_, kind) => kind,
    failed: (_, kind, name) =>
      kind === 'crl'
        ? msg('settings.certificates.revocation.errors.download_crl', { name })
        : msg('settings.certificates.revocation.errors.download_ocsp', { name }),
    failure: downloadFailure,
    async run(id, kind, name) {
      if (kind === 'ocsp') {
        const { payload } = OcspIndexSchema.parse(
          await getJson('/trust/crl/get_ocsp_info_data/{caref}', { caref: id })
        )
        saveText(payload, 'index.txt')
        return
      }
      const { crl } = CrlItemSchema.parse(await getJson('/trust/crl/get/{caref}', { caref: id }))
      // Without a list there is no text: saveText says so.
      saveText(crl?.text ?? '', `${crl?.descr || name}.crl`)
    },
  })

  return { list, counts, editor, removal, download }
})
