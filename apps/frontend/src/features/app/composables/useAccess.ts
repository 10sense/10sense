import { useRouter } from 'vue-router'
import { pluginMode } from '@/lib/mode'
import { pageAccess } from '../access'

type Access = Pick<ReturnType<typeof pageAccess>, 'allows' | 'opens' | 'opensTab'>

/**
 * Which pages to offer: those the login session's user can open. Without a session
 * (an API key, multi-admin) every page is.
 */
export function useAccess(): Access {
  if (pluginMode) return pageAccess(useRouter())
  return { allows: () => true, opens: () => true, opensTab: () => true }
}
