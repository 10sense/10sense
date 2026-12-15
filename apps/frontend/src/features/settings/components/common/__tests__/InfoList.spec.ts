import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import InfoList from '../InfoList.vue'

describe('InfoList', () => {
  it('lists each label with its value, in order', () => {
    const wrapper = mount(InfoList, {
      props: {
        items: [
          ['Issuer', 'Lab CA'],
          ['Serial', '42'],
        ],
      },
    })
    const list = wrapper.find('dl')
    expect(list.findAll('dt').map((n) => n.text())).toEqual(['Issuer', 'Serial'])
    expect(list.findAll('dd').map((n) => n.text())).toEqual(['Lab CA', '42'])
  })

  it('shows a dash for an empty value but not for zero', () => {
    const wrapper = mount(InfoList, {
      props: {
        items: [
          ['Alternative names', ''],
          ['Failures', '0'],
        ],
      },
    })
    expect(wrapper.findAll('dd').map((n) => n.text())).toEqual(['–', '0'])
  })
})
