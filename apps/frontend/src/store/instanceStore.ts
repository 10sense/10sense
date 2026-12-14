import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { msg } from '@shared/i18n/message'
import type { Instance, InstanceStatus } from '@shared/zod/multiadmin/instance.dto'
import { bus } from '@/lib/bus'
import { deleteInstance, instanceStatus, listInstances } from '@/lib/multiadminApi'
import { multiadminFailure } from '@/lib/multiadminErrors'
import { reloadTo } from '@/lib/reload'
import { listSlice } from './slices/list'

/** Per tab, so two tabs can work on two firewalls. */
const STORAGE_KEY = '10sense.instance'

/** Multi-admin: the managed firewalls and which one this tab is connected to. */
export const useInstanceStore = defineStore('instances', () => {
  const currentId = ref(sessionStorage.getItem(STORAGE_KEY))
  const statuses = ref<Record<string, InstanceStatus['status']>>({})

  function select(id: string | null) {
    currentId.value = id
    if (id) sessionStorage.setItem(STORAGE_KEY, id)
    else sessionStorage.removeItem(STORAGE_KEY)
  }

  const clear = () => select(null)

  const list = listSlice<Instance>({
    loadFailed: msg('multiadmin.errors.load'),
    describeError: multiadminFailure,
    async fetch() {
      const rows = await listInstances()
      // It may have been removed or disabled in another tab.
      if (currentId.value && !rows.some((r) => r.id === currentId.value && r.enabled)) {
        clear()
        // Leaves the page still showing that firewall (see the guard).
        bus.emit('instance:lost')
      }
      return rows
    },
  })

  const current = computed(() => list.rows.find((r) => r.id === currentId.value) ?? null)
  const enabled = computed(() => list.rows.filter((r) => r.enabled))

  let loaded = false
  let loading: Promise<void> | null = null

  function ensureLoaded(): Promise<void> {
    if (loaded) return Promise.resolve()
    loading ??= list.load().then(() => {
      loaded = !list.error
      loading = null
    })
    return loading
  }

  async function refreshStatuses(): Promise<void> {
    await Promise.all(
      enabled.value.map(async ({ id }) => {
        try {
          statuses.value[id] = (await instanceStatus(id)).status
        } catch {
          // Unknown, rather than a stale answer.
          delete statuses.value[id]
        }
      })
    )
  }

  function connect(id: string) {
    select(id)
    reloadTo('/dashboard')
  }

  async function remove(id: string): Promise<boolean> {
    const name = list.rows.find((r) => r.id === id)?.name ?? id
    try {
      await deleteInstance(id)
    } catch (error) {
      bus.emit('notify', {
        severity: 'danger',
        message: multiadminFailure(error, msg('multiadmin.errors.remove')),
      })
      return false
    }
    if (id === currentId.value) clear()
    await list.load()
    bus.emit('notify', { severity: 'success', message: msg('multiadmin.notify.removed', { name }) })
    return true
  }

  // The backend refused a firewall request because of the selection.
  bus.on('instance:lost', () => {
    // Already cleared, e.g. announced by the list load above.
    if (!currentId.value) return
    clear()
    void list.load()
  })

  return {
    list,
    statuses,
    currentId,
    current,
    enabled,
    ensureLoaded,
    refreshStatuses,
    connect,
    clear,
    remove,
  }
})
