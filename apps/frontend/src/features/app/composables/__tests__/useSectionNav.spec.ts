import { describe, expect, it } from 'vitest'
import { sections } from '../../sections'
import { divideForBar } from '../useSectionNav'

const ids = ({ bar, more }: ReturnType<typeof divideForBar>) => ({
  bar: bar.map((s) => s.id),
  more: more.map((s) => s.id),
})
const without = (...left: string[]) => sections.filter((s) => !left.includes(s.id))

describe('divideForBar', () => {
  it('gives the bar its four sections and More the rest, in the order of the rail', () => {
    expect(ids(divideForBar(sections))).toEqual({
      bar: ['dashboard', 'reporting', 'vpn', 'services'],
      more: ['interfaces', 'routing', 'firewall', 'settings', 'power', 'help'],
    })
  })

  it('moves the next sections up when the user has none of some of the four', () => {
    expect(ids(divideForBar(without('dashboard', 'vpn')))).toEqual({
      bar: ['reporting', 'interfaces', 'routing', 'services'],
      more: ['firewall', 'settings', 'power', 'help'],
    })
  })

  it('has no More when all of them fit', () => {
    const five = without('dashboard', 'reporting', 'interfaces', 'routing', 'vpn')
    expect(ids(divideForBar(five))).toEqual({
      bar: ['firewall', 'services', 'settings', 'power', 'help'],
      more: [],
    })
  })
})
