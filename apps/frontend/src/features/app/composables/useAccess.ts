import { useRouter } from 'vue-router'
import { pluginMode } from '@/lib/mode'
import { pageAccess } from '../access'

type Access = Pick<ReturnType<typeof pageAccess>, 'allows' | 'opens'>

/**
 * Which pages to offer: those the login session's user can open. Without a session
 * (an API key, multi-admin) every page is.
 */
export function useAccess(): Access {
  return pluginMode ? pageAccess(useRouter()) : { allows: () => true, opens: () => true }
}
