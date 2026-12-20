import { msg, text, type Message } from '@shared/i18n/message'
import {
  FirmwareStatusSchema,
  PackageChangesSchema,
  ProductCheckSchema,
  type CheckPackage,
  type FirmwareStatus,
} from '@shared/zod/settings/updates/firmwareStatus.dto'
import {
  ReleaseRefreshSchema,
  type ReleaseRefresh,
} from '@shared/zod/settings/updates/firmwareRelease.dto'
import { getJson, postJson, type GetPath, type RequestOptions } from '@/lib/api'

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
  /**
   * A release newer than the installed one in the firewall's release list,
   * whatever the check found; empty when there is none, or on a development
   * product. The check may not know it yet.
   */
  release: string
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
 * As upstream's dashboard (SystemController::systemInformationAction): the
 * release list's latest, if it is not the installed version without its patch
 * suffix (`26.7.9_2` is `26.7.9`). The list knows no newer one when it names
 * the installed version. Not on a development product.
 */
function newerRelease(product: FirmwareStatus['product']) {
  const { product_id = '', product_version = '', product_latest = '' } = product ?? {}
  if (!product_latest || product_id.includes('-devel')) return ''
  const installed = product_version.split(/\.0|[p_]/)[0]
  return product_latest === installed ? '' : product_latest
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
    release: newerRelease(product),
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
 * The result of the last update check and the newest release in the changelog (GET
 * core/firmware/status). Only reads what the firewall has: it never starts a
 * check. Rejects when the firewall does not answer or its answer is not one.
 */
export async function readUpdateStatus(options?: RequestOptions): Promise<UpdateStatus> {
  return toStatus(
    await (options ? getJson(STATUS, undefined, undefined, options) : getJson(STATUS))
  )
}

/** The firewall waits for the fetch: two mirror requests of up to 30 s each. */
const RELEASE_REFRESH_TIMEOUT = 75_000

/**
 * Asks the firewall to refresh its release list, which the status's `release`
 * comes from, without an update check (POST tensense/firmware/release, of the
 * os-10sense plugin). The firewall fetches at most once in 6 hours, whoever
 * asks. Never waits through an outage. Rejects when the firewall does not
 * answer, or has no such endpoint.
 */
export async function refreshReleaseList(): Promise<ReleaseRefresh['result']> {
  const answer = await postJson('/tensense/firmware/release', {}, undefined, {
    retry: false,
    timeout: RELEASE_REFRESH_TIMEOUT,
  })
  return ReleaseRefreshSchema.parse(answer).result
}

/**
 * What a status offers, by precedence: a major release or updates to install
 * now (what the last check found), else a newer release that the check
 * does not know yet, else that no check result is there to tell (`unchecked`:
 * never checked since boot, interrupted or flushed), else nothing. A failed
 * check is nothing: the Status page says why.
 */
export type UpdateAvailabilityKind = 'upgrade' | 'updates' | 'release' | 'unchecked' | 'none'

export interface UpdateAvailability {
  kind: UpdateAvailabilityKind
  /** The version it is about; empty when it has none to name, or for `none`. */
  version: string
}

export const NOTHING_AVAILABLE: UpdateAvailability = { kind: 'none', version: '' }

/** What `status` offers; nothing while no status is known. */
export function updateAvailability(status: UpdateStatus | null): UpdateAvailability {
  if (!status) return NOTHING_AVAILABLE
  if (status.state === 'upgrade' || status.state === 'updates') {
    return { kind: status.state, version: status.version }
  }
  if (status.release) return { kind: 'release', version: status.release }
  return status.state === 'unchecked' ? { kind: 'unchecked', version: '' } : NOTHING_AVAILABLE
}
