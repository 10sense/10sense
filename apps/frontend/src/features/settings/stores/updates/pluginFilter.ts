import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { useFirmwareInfoStore, type FirmwarePlugin } from './firmwareInfo'

export type InstalledChoice = 'all' | 'installed' | 'not_installed'

const searchText = ({ name, version, comment, repository }: FirmwarePlugin) =>
  [name, version, comment, repository].join('\n').toLowerCase()

/**
 * The filter bar of the Plugins tab: a search (every word must occur, like the
 * Packages search), the tier (as the firewall says it; can be empty), and
 * whether the plugin is installed. Each choice shows how many plugins it would
 * list given the others.
 */
export const usePluginFilterStore = defineStore('settings/pluginFilter', () => {
  const info = useFirmwareInfoStore()

  /** `null` for every tier. */
  const tier = ref<string | null>(null)
  const installed = ref<InstalledChoice>('all')
  const text = ref('')
  const words = computed(() => text.value.toLowerCase().split(/\s+/).filter(Boolean))

  const isActive = computed(
    () => tier.value !== null || installed.value !== 'all' || words.value.length > 0
  )

  const hasText = (row: FirmwarePlugin) => {
    const haystack = searchText(row)
    return words.value.every((word) => haystack.includes(word))
  }
  /** The plugins that the search leaves, which the counts are of. */
  const searched = computed(() => info.plugins.filter(hasText))
  const hasTier = (row: FirmwarePlugin) => tier.value === null || row.tier === tier.value
  const hasInstalled = (row: FirmwarePlugin) =>
    installed.value === 'all' || row.installed === (installed.value === 'installed')

  /** The plugins that match all three. */
  const filtered = computed(() => searched.value.filter((row) => hasTier(row) && hasInstalled(row)))

  /** The tiers the plugins are in, and the chosen one: ordered, "" last. */
  const tiers = computed(() => {
    const found = new Set(info.plugins.map((row) => row.tier))
    if (tier.value !== null) found.add(tier.value)
    return [...found].sort((a, b) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b)))
  })

  const tierCounts = computed(() => {
    const counts = new Map<string, number>()
    for (const row of searched.value) {
      if (hasInstalled(row)) counts.set(row.tier, (counts.get(row.tier) ?? 0) + 1)
    }
    return counts
  })
  /** Plugins of every tier, given the installed choice. */
  const allTiersCount = computed(() => searched.value.filter(hasInstalled).length)

  const installedCounts = computed<Record<InstalledChoice, number>>(() => {
    const rows = searched.value.filter(hasTier)
    const count = rows.filter((row) => row.installed).length
    return { all: rows.length, installed: count, not_installed: rows.length - count }
  })

  function clear() {
    tier.value = null
    installed.value = 'all'
    text.value = ''
  }

  return {
    tier,
    installed,
    text,
    isActive,
    filtered,
    tiers,
    tierCounts,
    allTiersCount,
    installedCounts,
    clear,
  }
})
