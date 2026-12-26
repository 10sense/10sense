import { describe, expect, it } from 'vitest'
import { computed } from 'vue'
import { mount } from '@vue/test-utils'
import { tabLoadFailedKey } from '@/features/app/components/apiNotice'
import StatCards from '../StatCards.vue'

const stats = [
  { label: 'Total', value: '12', note: 'queries' },
  { label: 'Blocked', value: undefined },
]
const values = (props: Record<string, unknown> = {}, tabFailed = false) =>
  mount(StatCards, {
    props: { stats, ...props },
    global: { provide: { [tabLoadFailedKey as symbol]: computed(() => tabFailed) } },
  })
    .findAll('dd')
    .map((dd) => dd.text())

describe('StatCards', () => {
  it('shows each value with its note, and a dash for one that is not there', () => {
    expect(values()).toEqual(['12', 'queries', '–'])
  })

  it('has placeholder lines, for the number and its note, for a value that is not there yet while loading', () => {
    const wrapper = mount(StatCards, { props: { stats, loading: true } })
    expect(wrapper.findAll('.v-skeleton-loader')).toHaveLength(2)
  })

  it('shows no value from before when the numbers did not load: its own load, or else the tab’s', () => {
    expect(values({ failed: true })).toEqual(['–', '–'])
    expect(values({}, true)).toEqual(['–', '–'])
    expect(values({ failed: true, loading: true })).toEqual(['–', '–'])
    // Its own source answered, whatever else in the tab did not.
    expect(values({ failed: false }, true)).toEqual(['12', 'queries', '–'])
  })
})
