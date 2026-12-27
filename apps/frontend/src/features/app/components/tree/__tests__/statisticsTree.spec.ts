import { describe, expect, it } from 'vitest'
import { toTree } from '../statisticsTree'

describe('toTree', () => {
  it('nests names as branches, in order; a leaf is "name: value"', () => {
    expect(
      toTree({
        'state-table': { searches: { total: 7340, rate: 73.4 } },
        'tcp.first': '120s',
      })
    ).toEqual([
      {
        value: '/state-table',
        title: 'state-table',
        children: [
          {
            value: '/state-table/searches',
            title: 'searches',
            children: [
              { value: '/state-table/searches/total', title: 'total: 7,340' },
              { value: '/state-table/searches/rate', title: 'rate: 73.4' },
            ],
          },
        ],
      },
      { value: '/tcp.first', title: 'tcp.first: 120s' },
    ])
  })

  it('names an empty value, or an empty branch, alone', () => {
    expect(toTree({ inserted: null, nodes: {}, flags: [] })).toEqual([
      { value: '/inserted', title: 'inserted' },
      { value: '/nodes', title: 'nodes' },
      { value: '/flags', title: 'flags' },
    ])
  })

  it('names the entries of a list by their "name" or "interface-name", told apart by pid and number', () => {
    const [list] = toTree({
      entries: [
        { pid: 81592, 'interface-name': 'vtnet0' },
        { pid: 39341, 'interface-name': 'vtnet0' },
        { pid: 39341, 'interface-name': 'vtnet0' },
        { name: 'ip', 'interface-name': 'vtnet1' },
        { work: 1 },
        { name: '4' },
      ],
    })
    expect(list!.children!.map(({ value, title }) => [value, title])).toEqual([
      ['/entries/vtnet0:81592', 'vtnet0'],
      ['/entries/vtnet0:39341', 'vtnet0'],
      ['/entries/vtnet0:39341#2', 'vtnet0'],
      ['/entries/ip', 'ip'],
      ['/entries/4', '4'],
      ['/entries/4#2', '4'],
    ])
    // Only a list's: an entry with a name of its own keeps it.
    expect(toTree({ enc: { name: 'enc0' } })[0]!.title).toBe('enc')
  })

  it('numbers the entries of a list, and is empty for anything but a branch', () => {
    expect(toTree({ ports: ['80', '443'] })[0]!.children).toEqual([
      { value: '/ports/0', title: '0: 80' },
      { value: '/ports/1', title: '1: 443' },
    ])
    expect(toTree(undefined)).toEqual([])
    expect(toTree('text')).toEqual([])
  })
})
