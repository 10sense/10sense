import { defineStore } from 'pinia'
import { msg } from '@shared/i18n/message'
import { SaveResultSchema } from '@shared/zod/common.dto'
import { ApiKeyCreatedSchema, ApiKeySearchSchema } from '@shared/zod/settings/users/apiKeys.dto'
import { postJson, postSearch } from '@/lib/api'
import { bus } from '@/lib/bus'
import { actionSlice, listSlice } from '@/store/slices'

export interface ApiKey {
  id: string
  username: string
  key: string
}

/** A new key. The secret exists nowhere else: the firewall keeps only its hash. */
export interface NewApiKey {
  key: string
  secret: string
  /** The firewall's. */
  hostname: string
}

/**
 * API keys (the `*ApiKey` actions of OPNsense\Auth\Api\UserController). They
 * take effect at once. The secret of a new one never enters the store's state.
 */
export const useApiKeysStore = defineStore('settings/apiKeys', () => {
  /** The keys of every user: the firewall has no list per user. */
  const list = listSlice<ApiKey>({
    loadFailed: msg('settings.users.users.api_keys.errors.load'),
    async fetch() {
      const { rows } = ApiKeySearchSchema.parse(await postSearch('/auth/user/search_api_key'))
      return rows
    },
  })

  /**
   * Creates a key and hands it to `show`, which returns false when there is
   * nobody to show it to any more.
   */
  const creation = actionSlice<[username: string, show: (key: NewApiKey) => boolean]>({
    failed: msg('settings.users.users.api_keys.errors.create'),
    async run(username, show) {
      try {
        const answer = ApiKeyCreatedSchema.parse(
          await postJson('/auth/user/add_api_key/{username}', {}, { username })
        )
        // The answer gives no reason.
        if (answer.result === 'failed') return []
        const { key, secret, hostname } = answer
        if (!show({ key, secret, hostname })) {
          bus.emit('notify', {
            severity: 'warning',
            message: msg('settings.users.users.api_keys.notify.abandoned', { username }),
          })
        }
      } finally {
        // Also after a failure, as there may be a key all the same. Not awaited:
        // the new key need not wait for the list.
        void list.load()
      }
    },
  })

  const removal = actionSlice<[id: string]>({
    failed: msg('settings.users.users.api_keys.errors.remove'),
    done: msg('settings.users.users.api_keys.notify.removed'),
    key: (id) => id,
    async run(id) {
      try {
        const { result } = SaveResultSchema.parse(
          await postJson('/auth/user/del_api_key/{id}', {}, { id })
        )
        if (result !== 'deleted') return []
      } finally {
        // Also after a failure, as the key may be gone all the same.
        await list.load()
      }
    },
  })

  return { list, creation, removal }
})
