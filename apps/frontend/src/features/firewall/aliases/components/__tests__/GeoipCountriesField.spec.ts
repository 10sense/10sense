import { afterEach, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import type { Region } from '../../stores/aliasLookups'
import GeoipCountriesField from '../GeoipCountriesField.vue'

enableAutoUnmount(afterEach)

const regions: Region[] = [
  { name: 'Asia', countries: [{ value: 'JP', label: 'Japan' }] },
  { name: 'Europe', countries: [{ value: 'NL', label: 'Netherlands' }] },
]
const mountField = (props: { regions: Region[]; error?: string }) =>
  mount(GeoipCountriesField, {
    props: { id: 'countries', label: 'Countries', modelValue: [], ...props },
  })
const invalidIds = (wrapper: ReturnType<typeof mountField>) =>
  wrapper.findAll('[aria-invalid=true]').map((el) => el.attributes('id'))

it('marks the list of each region invalid with a message', async () => {
  const wrapper = mountField({ regions })
  expect(invalidIds(wrapper)).toEqual([])
  await wrapper.setProps({ error: 'Choose a country.' })
  expect(invalidIds(wrapper)).toEqual(['countries-asia', 'countries-europe'])
})

it('is invalid itself while there are no regions to choose from', () => {
  expect(invalidIds(mountField({ regions: [], error: 'Choose a country.' }))).toEqual(['countries'])
})
