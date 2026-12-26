import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { msg, type Message } from '@shared/i18n/message'
import { FirmwareInfoSchema } from '@shared/zod/settings/updates/firmwareInfo.dto'
import { getJson } from '@/lib/api'
import { failure, saysDenied } from '@/lib/apiErrors'
import { useFirmwareJobStore } from './job'

export interface FirmwarePackage {
  name: string
  version: string
  comment: string
  /** As the firewall formats it (`4.2MiB`); empty or "N/A" when it does not know. */
  size: string
  /**
   * "1" only for an installed package that is locked. Everything else, an installed
   * unlocked package included, is "N/A": the firewall turns every empty value into it.
   */
  locked: boolean
  automatic: boolean
  license: string
  /** "N/A" for a package that is in no repository. */
  repository: string
  origin: string
  /**
   * A repository lists it. False for `base` and `kernel` (only the local query
   * knows them), for a package that no repository offers any more, and for every
   * package when the firewall could not reach its mirror: do not read it as "orphaned".
   */
  provided: boolean
  installed: boolean
  path: string
  /** A plugin that is in the configuration, or a package that was installed as a dependency. */
  configured: boolean
}

export interface FirmwarePlugin extends FirmwarePackage {
  /** "1" to "4"; community plugins are "4". Can be empty: upstream does not check the lookup. */
  tier: string
}

export interface FirmwareRelease {
  series: string
  version: string
  /** ISO date. */
  date: string
}

/** The firewall takes a while: it refreshes its package catalogue first. */
const TIMEOUT = 60_000

const flag = (value: string) => value === '1'

/**
 * The day of a release, at local midnight so that it does not move with the
 * time zone. Null for a date the firewall could not read (`0000-00-00`).
 */
export function releaseDay({ date }: FirmwareRelease): Date | null {
  const [year, month, day] = date.split('-').map(Number)
  return year && month && day && date.length === 10 ? new Date(year, month - 1, day) : null
}

/**
 * The page of a release on GitHub: opnsense/core tags each one by its version.
 * Empty for a version that is not a plain release number.
 */
export function releaseUrl(version: string) {
  return /^\d+(?:\.\d+)+$/.test(version)
    ? `https://github.com/opnsense/core/releases/tag/${version}`
    : ''
}

/**
 * The listed release a version belongs to: itself, or the release it patches
 * (`26.7.11p1`, `26.7.11_1`) or names with a trailing `.0`, which have no row
 * or notes of their own. A version it cannot place stays as it is. Upstream
 * strips the patch and the first `.0` anywhere in the version, which can name
 * the wrong release (`26.0.5` becomes `26.5`).
 */
export function releaseOf(version: string, listed: string[]) {
  if (!version || listed.includes(version)) return version
  const patched = listed.find(
    (release) =>
      version.startsWith(release) && /^(?:\.0)?(?:[p_]\d+)?$/.test(version.slice(release.length))
  )
  return patched ?? version
}

/**
 * What the firewall knows about its software (OPNsense\Core\Api\FirmwareController
 * `info`): the product, every package, the plugins and the changelog.
 *
 * One store for the Updates tabs that read it (Status, Plugins, Packages). The
 * request is slow and refreshes the firewall's package catalogue (`pkg update`),
 * so:
 * - `load()` asks once, and a load that runs is shared. A tab calls it when it
 *   opens, and that costs nothing when the data is there.
 * - `reload()` asks again, e.g. for Retry. It is also called after a job ends
 *   (a job changes packages), but only when something has asked for the data.
 *   A reload requested while a request runs gets a request of its own after it,
 *   as the one that runs may have been asked before what changed.
 * - A failed reload keeps the data it has, and `error` says why it failed.
 */
export const useFirmwareInfoStore = defineStore('settings/firmwareInfo', () => {
  const productId = ref('')
  const productVersion = ref('')
  /** `CORE_*` and `product_*` values; their types are the firewall's. */
  const product = ref<Record<string, unknown>>({})
  // Replaced as a whole, never changed inside: about 1,000 rows need no deep proxies.
  const packages = shallowRef<FirmwarePackage[]>([])
  const plugins = shallowRef<FirmwarePlugin[]>([])
  const changelog = shallowRef<FirmwareRelease[]>([])

  /** The data has loaded at least once. */
  const isLoaded = ref(false)
  const loading = ref(false)
  const error = ref<Message[] | null>(null)
  /** The last load was refused, for a missing privilege. */
  const denied = computed(() => saysDenied(error.value))

  const installedPackages = computed(() => packages.value.filter((p) => p.installed))
  /** The listed release that is installed; empty when there is none. */
  const installedRelease = computed(() => {
    const listed = changelog.value.map((release) => release.version)
    const release = releaseOf(productVersion.value, listed)
    return listed.includes(release) ? release : ''
  })

  async function fetchInfo() {
    try {
      const info = FirmwareInfoSchema.parse(
        await getJson('/core/firmware/info', undefined, undefined, { timeout: TIMEOUT })
      )
      productId.value = info.product_id ?? ''
      productVersion.value = info.product_version ?? ''
      product.value = info.product ?? {}
      packages.value = info.package.map(toPackage)
      plugins.value = (info.plugin ?? []).map((p) => ({ ...toPackage(p), tier: p.tier }))
      changelog.value = info.changelog ?? []
      isLoaded.value = true
      error.value = null
    } catch (e) {
      error.value = failure(e, msg('settings.updates.info.errors.load'))
    }
  }

  let running: Promise<void> | null = null
  let again = false

  function run(): Promise<void> {
    running ??= (async () => {
      loading.value = true
      try {
        do {
          again = false
          await fetchInfo()
        } while (again)
      } finally {
        loading.value = false
        running = null
      }
    })()
    return running
  }

  /** Loads unless the data is there; shares a load that runs. */
  const load = () => (isLoaded.value ? Promise.resolve() : run())

  function reload(): Promise<void> {
    if (running) again = true
    return run()
  }

  // Packages change when a job ends. It lasts as long as the store. A request that
  // runs may have been answered before the change, and a failed one (the firewall
  // reboots) should not stay failed: only when nothing has asked yet is there nothing to do.
  useFirmwareJobStore().onFinished(() => {
    if (isLoaded.value || running || error.value) void reload()
  })

  return {
    productId,
    productVersion,
    product,
    packages,
    plugins,
    changelog,
    installedPackages,
    installedRelease,
    isLoaded,
    loading,
    error,
    denied,
    load,
    reload,
  }
})

function toPackage(row: {
  name: string
  version: string
  comment: string
  flatsize: string
  locked: string
  automatic: string
  license: string
  repository: string
  origin: string
  provided: string
  installed: string
  path: string
  configured: string
}): FirmwarePackage {
  return {
    name: row.name,
    version: row.version,
    comment: row.comment,
    size: row.flatsize,
    locked: flag(row.locked),
    automatic: flag(row.automatic),
    license: row.license,
    repository: row.repository,
    origin: row.origin,
    provided: flag(row.provided),
    installed: flag(row.installed),
    path: row.path,
    configured: flag(row.configured),
  }
}
