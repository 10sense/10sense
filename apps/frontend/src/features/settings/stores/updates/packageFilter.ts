import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { useFirmwareInfoStore, type FirmwarePackage } from './firmwareInfo'

const searchText = ({ name, version, comment, repository, license }: FirmwarePackage) =>
  [name, version, comment, repository, license].join('\n').toLowerCase()

/**
 * The text filter of the Packages tab, which is in the context panel while the
 * list is in the page. Like upstream's search: every word must occur.
 */
export const usePackageFilterStore = defineStore('settings/packageFilter', () => {
  const info = useFirmwareInfoStore()

  const text = ref('')
  const words = computed(() => text.value.toLowerCase().split(/\s+/).filter(Boolean))
  const isActive = computed(() => words.value.length > 0)
  /** The installed packages that match. */
  const filtered = computed(() =>
    info.installedPackages.filter((row) => {
      const haystack = searchText(row)
      return words.value.every((word) => haystack.includes(word))
    })
  )

  return { text, isActive, filtered }
})
