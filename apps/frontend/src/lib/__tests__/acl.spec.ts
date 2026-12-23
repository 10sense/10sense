import { describe, expect, it } from 'vitest'
import { urlMask } from '../acl'

// As OPNsense\Core\ACL::urlMatch(), with patterns of core's ACL.xml files.
describe('urlMask', () => {
  it.each([
    ['*', '/'],
    ['*', '/api/anything/at/all'],
    ['api/firewall/alias/*', '/api/firewall/alias/search_item'],
    ['api/firewall/alias/*', '/api/firewall/alias/'],
    ['api/firewall/alias/*', '/api/firewall/alias'],
    ['api/firewall/alias/search*', '/api/firewall/alias/search_item'],
    ['ui/core/dashboard', '/ui/core/dashboard'],
    ['system_general.php*', '/system_general.php?act=x'],
    ['page.php?if=*', '/page.php?if=wan'],
    ['page.php?a=1&*', '/page.php?a=1'],
  ])('%s matches %s', (pattern, url) => {
    expect(urlMask(pattern).test(url)).toBe(true)
  })

  it.each([
    ['api/firewall/alias/*', '/api/firewall/alias_util/aliases'],
    ['api/firewall/alias/*', '/x/api/firewall/alias/get'],
    ['ui/core/dashboard', '/ui/core/dashboard/more'],
    // A dot is a dot.
    ['system_general.php*', '/system_generalxphp'],
    ['', '/api'],
  ])('%s does not match %s', (pattern, url) => {
    expect(urlMask(pattern).test(url)).toBe(false)
  })

  it('matches nothing with a pattern that is not valid on the firewall either', () => {
    expect(urlMask('page.php?*').test('/page.php?')).toBe(false)
  })
})
