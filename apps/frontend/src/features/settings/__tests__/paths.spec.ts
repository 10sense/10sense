import { describe, expect, it } from 'vitest'
import { editPath, settingsPaths } from '../paths'

describe('editPath', () => {
  it('appends the record to its list', () => {
    expect(editPath(settingsPaths.hardwareTunables, 'vfs.read_max')).toBe(
      '/settings/hardware/tunables/edit/vfs.read_max'
    )
  })

  it('keeps an id with reserved characters in one segment', () => {
    expect(editPath(settingsPaths.activityStatistics, 'a/b c?')).toBe(
      '/settings/activity/statistics/edit/a%2Fb%20c%3F'
    )
  })
})
