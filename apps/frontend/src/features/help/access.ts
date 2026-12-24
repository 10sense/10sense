import type { AccessMap } from '@/features/app/access'
import { helpPaths } from './paths'

/** Open to everyone: the section asks nothing of the firewall. */
export const helpAccess: AccessMap = { [helpPaths.section]: [] }
