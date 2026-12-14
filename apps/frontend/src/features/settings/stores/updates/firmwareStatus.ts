import { ref, shallowRef, watch } from 'vue'
import { defineStore } from 'pinia'
import { msg, text, type Message } from '@shared/i18n/message'
import {
  FirmwareStatusSchema,
  PackageChangesSchema,
  ProductCheckSchema,
  type CheckPackage,
  type FirmwareStatus,
} from '@shared/zod/settings/updates/firmwareStatus.dto'
import { getJson, type GetPath } from '@/lib/api'
import { failure } from '@/lib/apiErrors'
import { useFirmwareJobStore } from './job'

/**
 * - `unchecked`: no check result is on the firewall. Never ran, was interrupted
 *   (the check deletes the old result when it starts) or was flushed by a change
 *   of the firmware settings. Not the same as `current`.
 * - `current`: a check ran to its end and found nothing to update.
 * - `updates`: a check found updates (upstream's `update`).
 * - `upgrade`: a check found a new major release (upstream's `upgrade`).
 * - `error`: the check could not reach or trust the repository, or the status
 *   could not be worked out.
 */
export type UpdateState = 'unchecked' | 'current' | 'updates' | 'upgrade' | 'error'

/** What installing does to one package, upstream's "required action". */
export type ChangeKind = 'upgrade' | 'downgrade' | 'new' | 'reinstall' | 'remove'

export interface PackageChange {
  name: string
  kind: ChangeKind
  /** The installed version; empty for a new package. */
  current: string
  /** The version installed after; empty for a package that is removed. */
  next: string
  repository: string
}

/**
 * Whether the last check reached the mirror and trusted its repository.
 * `unknown`: no check result, or one that failed before it got that far.
 */
export type MirrorState = 'ok' | 'error' | 'unknown'

export interface UpdateStatus {
  state: UpdateState
  /**
   * The firewall's sentence, verbatim; ours when it sent none. Shown only for
   * `error`: for the other states it is in the firewall's language and its
   * numbers are worked out from `changes`.
   */
  message: Message
  /** The version an update or upgrade installs; empty if it has none to name. */
  version: string
  /** Installing what was found reboots the firewall. */
  reboot: boolean
  /** What to read before a major upgrade, as plain text. */
  instructions: string
  /** What an update or upgrade changes, sorted by name; empty for the other states. */
  changes: PackageChange[]
  /** What installing it downloads, in bytes; 0 if unknown or for the other states. */
  downloadSize: number
  /** The repository URL the firewall uses, without a subscription key's place; empty if unknown. */
  mirror: string
  mirrorState: MirrorState
  /** Until when a business edition is licensed, as the firewall wrote it; empty otherwise. */
  licensedUntil: string
}

/** Upstream shows the value as text; a number or string is kept, anything else dropped. */
function licensedUntil(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : ''
}

function mirrorState(state: UpdateState, { connection, repository }: FirmwareStatus): MirrorState {
  if (state === 'unchecked' || (connection === undefined && repository === undefined)) {
    return 'unknown'
  }
  return connection === 'ok' && repository === 'ok' ? 'ok' : 'error'
}

const states: Record<string, UpdateState> = {
  update: 'updates',
  upgrade: 'upgrade',
  error: 'error',
}

/** The product package's new version. An update of other packages only has none. */
function updateVersion({ all_packages, product_target }: FirmwareStatus) {
  const changes = PackageChangesSchema.safeParse(all_packages)
  const version = changes.success ? changes.data[product_target ?? '']?.new : undefined
  // "N/A": the package is removed.
  return version && version !== 'N/A' ? version : ''
}

/**
 * The firewall's HTML as plain text, one line per block. Parsed, not rendered:
 * nothing in it runs or loads.
 */
function plainText(html: string) {
  const { body } = new DOMParser().parseFromString(html, 'text/html')
  for (const block of body.querySelectorAll('p, li, br, div, h1, h2, h3, h4, h5, h6, tr')) {
    block.append('\n')
  }
  return (body.textContent ?? '')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
}

const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' })

/** One package of a list, as what installing does to it. */
function toChange(kind: ChangeKind, pkg: CheckPackage): PackageChange {
  const { name, version = '', current_version = '', new_version = '', repository = '' } = pkg
  const [current, next] =
    kind === 'new'
      ? ['', version]
      : kind === 'remove'
        ? [version, '']
        : kind === 'reinstall'
          ? [version, version]
          : [current_version, new_version]
  return { name, kind, current, next, repository }
}

/**
 * What an update changes. As upstream: a package in more than one list takes
 * the last of these, and the lists are sorted naturally by name.
 */
function updateChanges(answer: FirmwareStatus) {
  const byName = new Map<string, PackageChange>()
  const lists: [ChangeKind, CheckPackage[] | undefined][] = [
    ['new', answer.new_packages],
    ['reinstall', answer.reinstall_packages],
    ['upgrade', answer.upgrade_packages],
    ['downgrade', answer.downgrade_packages],
    ['remove', answer.remove_packages],
  ]
  for (const [kind, list] of lists) {
    for (const pkg of list ?? []) byName.set(pkg.name, toChange(kind, pkg))
  }
  return sortByName([...byName.values()])
}

const unitFactors: Record<string, number> = {
  k: 2 ** 10,
  m: 2 ** 20,
  g: 2 ** 30,
  t: 2 ** 40,
  p: 2 ** 50,
}

/**
 * pkg's `download_size` ("239MiB", "12.4MiB", "512B") in bytes. Upstream reads
 * only the whole number (`\d+`), so it drops the decimals of "12.4MiB": these
 * are kept here.
 */
function parseSize(text = '') {
  let bytes = 0
  for (const part of text.split(',')) {
    const match = /(\d+(?:\.\d+)?)\s*([a-z])?/i.exec(part)
    if (match) bytes += Number(match[1]) * (unitFactors[match[2]?.toLowerCase() ?? ''] ?? 1)
  }
  return bytes
}

/** The sizes that the lists give (the sets'), in bytes. */
const listSize = (lists: (CheckPackage[] | undefined)[]) =>
  lists.flat().reduce((sum, pkg) => {
    const size = Number(pkg?.size)
    return pkg?.size && Number.isFinite(size) ? sum + size : sum
  }, 0)

/** As upstream: an update downloads its packages and its sets, an upgrade only its sets. */
function downloadSize(state: UpdateState, answer: FirmwareStatus) {
  if (state === 'upgrade') return listSize([answer.upgrade_sets])
  if (state !== 'updates') return 0
  const lists = [
    answer.new_packages,
    answer.reinstall_packages,
    answer.upgrade_packages,
    answer.downgrade_packages,
    answer.remove_packages,
  ]
  return listSize(lists) + parseSize(answer.download_size)
}

const sortByName = (changes: PackageChange[]) =>
  changes.sort((a, b) => collator.compare(a.name, b.name))

function toStatus(raw: unknown): UpdateStatus {
  const answer = FirmwareStatusSchema.parse(raw)
  const { status, status_msg, product } = answer
  const check = ProductCheckSchema.safeParse(product?.product_check)
  // Upstream's "none" says both "up to date" and "never checked": only the check result tells.
  const state: UpdateState =
    status === 'none' ? (check.success ? 'current' : 'unchecked') : (states[status] ?? 'error')
  const version =
    state === 'updates'
      ? updateVersion(answer)
      : state === 'upgrade'
        ? (answer.upgrade_major_version ?? '')
        : ''
  return {
    version,
    reboot: answer.status_reboot === '1',
    instructions: state === 'upgrade' ? plainText(answer.upgrade_major_message ?? '') : '',
    state,
    message: status_msg ? text(status_msg) : msg('settings.updates.status.no_message'),
    // An upgrade installs the sets; upstream offers it only when there is no update.
    changes:
      state === 'updates'
        ? updateChanges(answer)
        : state === 'upgrade'
          ? sortByName((answer.upgrade_sets ?? []).map((set) => toChange('upgrade', set)))
          : [],
    downloadSize: downloadSize(state, answer),
    mirror: (product?.product_mirror ?? '').replace('/${SUBSCRIPTION}', ''),
    mirrorState: mirrorState(state, answer),
    licensedUntil: licensedUntil(product?.product_license?.valid_to),
  }
}

/**
 * The spec lists `status` for POST only, because the generator took it for a
 * mutation. The action answers GET too, and only a POST runs a check
 * (`firmware probe`, which is the check itself, in line): a GET just reads its
 * result, and that is all that is wanted here.
 */
const STATUS = '/core/firmware/status' as GetPath

/**
 * The result of the last update check (GET core/firmware/status, which only
 * reads it: the check itself is a firmware job of the job store).
 *
 * `load()` asks again every time, as the call is cheap and nothing else tells
 * whether the result is still there. While a job runs the old result is kept
 * (a check deletes the firewall's as it starts), and it is read again when the
 * job ends, however it ends: a check that did not get to the end has left no
 * result, which reads as `unchecked`, never as `current`. A failed read leaves
 * no status, and `error` says why.
 */
export const useFirmwareStatusStore = defineStore('settings/firmwareStatus', () => {
  const status = shallowRef<UpdateStatus | null>(null)
  const loading = ref(false)
  const error = ref<Message[] | null>(null)

  let latest = 0
  /** Someone has asked for the status: only then is it kept up to date. */
  let asked = false
  async function load() {
    asked = true
    const call = ++latest
    loading.value = true
    try {
      const next = toStatus(await getJson(STATUS))
      if (call !== latest) return
      // What a job has deleted does not replace what was held.
      if (!status.value || !jobRuns()) status.value = next
      error.value = null
    } catch (e) {
      if (call !== latest) return
      // What was held is not kept: it may be the result of a check that is gone.
      // While a job runs it is: the firewall may only be restarting its web server.
      if (!jobRuns()) status.value = null
      error.value = failure(e, msg('settings.updates.status.errors.load'))
    } finally {
      if (call === latest) loading.value = false
    }
  }

  const job = useFirmwareJobStore()
  const jobRuns = () => job.status === 'running' || job.status === 'rebooting'
  // A read that began before the job is out of date.
  watch(jobRuns, (runs) => {
    if (!runs) return
    latest++
    loading.value = false
  })
  // However a job ends, well, given up or lost: the result is read again. The
  // job store's own callbacks are not called for one that is given up.
  watch(
    () => job.busy,
    (busy, was) => {
      if (was && !busy && asked) void load()
    }
  )

  return { status, loading, error, load }
})
