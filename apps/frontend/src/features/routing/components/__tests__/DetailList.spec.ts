import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import DetailList from '../DetailList.vue'

describe('DetailList', () => {
  it('renders each pair as dt/dd', () => {
    const wrapper = mount(DetailList, {
      props: {
        items: [
          ['Status', 'Online'],
          ['Loss', '0%'],
        ],
      },
    })
    expect(wrapper.findAll('dt').map((n) => n.text())).toEqual(['Status', 'Loss'])
    expect(wrapper.findAll('dd').map((n) => n.text())).toEqual(['Online', '0%'])
  })
})
