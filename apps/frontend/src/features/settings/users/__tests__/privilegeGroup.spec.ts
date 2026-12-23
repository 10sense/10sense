import { describe, expect, it } from 'vitest'
import { privilegeGroup } from '../privilegeGroup'

const group = (label: string, value = 'page-x') => privilegeGroup({ value, label })

describe('privilegeGroup', () => {
  it('is the text before the first colon', () => {
    expect(group('Diagnostics: Logs: Firewall: Live View')).toBe('Diagnostics')
    expect(group('All pages')).toBeUndefined()
  })

  it('leaves out the privilege that denies, so that a whole area only grants', () => {
    expect(group('System: Deny config write', 'user-config-readonly')).toBeUndefined()
  })
})
