import { actionSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'

/** New key material, handed to `use` (e.g. to set it in the form); `args` choose the kind. */
export function keySlice<Key, Args extends unknown[] = []>(fetch: (...args: Args) => Promise<Key>) {
  return actionSlice<[use: (key: Key) => void, ...args: Args]>({
    failed: msg('vpn.generator.errors.generate_key'),
    async run(use, ...args) {
      use(await fetch(...args))
    },
  })
}
