import { ref } from 'vue'
import { useTimeoutFn } from '@vueuse/core'
import { copyText, type CopyResult } from '@/lib/clipboard'

/** How long (ms) the result of a copy shows. */
export const COPY_SHOWN = 2000

/** Copies text, and keeps the result for as long as `CopiedBadge` shows it. */
export function useCopy() {
  const result = ref<CopyResult | null>(null)
  /** Changes with each copy: the badge's `key`, so that its fade starts over. */
  const copies = ref(0)
  const { start } = useTimeoutFn(() => (result.value = null), COPY_SHOWN, { immediate: false })

  async function copy(text: string) {
    copies.value++
    result.value = await copyText(text)
    start()
  }

  return { result, copies, copy }
}
