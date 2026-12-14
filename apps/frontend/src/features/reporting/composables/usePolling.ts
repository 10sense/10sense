import { onBeforeUnmount, onMounted, toValue, type MaybeRefOrGetter } from 'vue'

/**
 * Calls `run`, which must not reject, again and again while the component is
 * mounted and its page is visible: every `interval` ms, or as soon as the last
 * call has ended if that takes longer.
 */
export function usePolling(run: () => Promise<unknown>, interval: MaybeRefOrGetter<number>) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let isStopped = false

  async function tick() {
    const start = Date.now()
    if (!document.hidden) await run()
    if (isStopped) return
    timer = setTimeout(() => void tick(), Math.max(0, start + toValue(interval) - Date.now()))
  }

  onMounted(() => void tick())
  onBeforeUnmount(() => {
    isStopped = true
    clearTimeout(timer)
  })
}
