import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { usePrivilegesStore, type Privilege } from './privileges'

const searchText = ({ id, name, match, users, groups }: Privilege) =>
  [id, name, match, ...users, ...groups].join('\n').toLowerCase()

/** The text filter of the privileges tab. Like upstream's search: every word must occur. */
export const usePrivilegeFilterStore = defineStore('settings/privilegeFilter', () => {
  const privileges = usePrivilegesStore()

  const text = ref('')
  const words = computed(() => text.value.toLowerCase().split(/\s+/).filter(Boolean))
  const isActive = computed(() => words.value.length > 0)
  const filtered = computed(() =>
    privileges.list.rows.filter((row) => {
      const haystack = searchText(row)
      return words.value.every((word) => haystack.includes(word))
    })
  )

  return { text, isActive, filtered }
})
