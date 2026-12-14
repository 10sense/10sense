import { ref, shallowRef } from 'vue'
import { isAxiosError } from 'axios'

export type ResourceError = 'denied' | 'failed'

/** One polled API resource. A failed refresh keeps the last data. */
export function useResource<T>(load: () => Promise<T>) {
  const data = shallowRef<T | null>(null)
  const error = ref<ResourceError | null>(null)
  let inFlight: Promise<void> | null = null

  async function run() {
    try {
      data.value = await load()
      error.value = null
    } catch (cause) {
      console.error('Failed to load from the firewall', cause)
      error.value = isAxiosError(cause) && cause.response?.status === 403 ? 'denied' : 'failed'
    }
  }

  /** Concurrent calls share the request already running. */
  function refresh(): Promise<void> {
    inFlight ??= run().finally(() => {
      inFlight = null
    })
    return inFlight
  }

  return { data, error, refresh }
}
