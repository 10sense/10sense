import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import OutputBlock from '../OutputBlock.vue'

enableAutoUnmount(afterEach)

const block = (wrapper: ReturnType<typeof mount>) => wrapper.find<HTMLElement>('pre')

describe('OutputBlock', () => {
  it('is a named region that the keyboard can reach', () => {
    const pre = block(mount(OutputBlock, { props: { label: 'Job output', text: 'done' } }))
    expect(pre.attributes()).toMatchObject({
      role: 'region',
      'aria-label': 'Job output',
      tabindex: '0',
    })
  })

  it('shows the text exactly as given', () => {
    const text = '  indented\n\n\tlast line'
    const pre = block(mount(OutputBlock, { props: { label: 'Output', text } }))
    expect(pre.element.textContent).toBe(text)
  })

  it.each([
    ['plain', undefined],
    ['with line classes', () => 'fw-bold'],
  ])('shows markup as text, %s', (_, lineClass) => {
    const text = '<script>alert(1)</script><b>x</b>'
    const pre = block(mount(OutputBlock, { props: { label: 'Output', text, lineClass } }))
    expect(pre.element.textContent).toContain(text)
    expect(pre.find('script, b').exists()).toBe(false)
  })

  it('gives each line its class and keeps the text and its line breaks', () => {
    const lineClass = (line: string) => (line.startsWith('+') ? 'added' : undefined)
    const text = '+ added\n\n- removed'
    const pre = block(mount(OutputBlock, { props: { label: 'Changes', text, lineClass } }))
    expect(pre.findAll('.added').map((n) => n.element.textContent)).toEqual(['+ added\n'])
    expect(pre.element.textContent).toBe(`${text}\n`)
  })

  describe('following a growing log', () => {
    /** jsdom has no layout: 20px per line in a 100px high block. */
    function layout(wrapper: ReturnType<typeof mount>) {
      const el = block(wrapper).element
      let top = 0
      const height = () => (el.textContent ?? '').split('\n').length * 20
      Object.defineProperties(el, {
        clientHeight: { value: 100 },
        scrollHeight: { get: height },
        scrollTop: {
          get: () => top,
          // As a browser does, clamp to the scrollable range.
          set: (v: number) => (top = Math.max(0, Math.min(v, height() - 100))),
        },
      })
      return el
    }
    const lines = (n: number) => Array.from({ length: n }, (_, i) => `line ${i}`).join('\n')
    const mountLog = (n: number, follow = true) =>
      mount(OutputBlock, { props: { label: 'Log', text: lines(n), follow } })

    it('keeps the end in view', async () => {
      const wrapper = mountLog(5)
      const el = layout(wrapper)
      await wrapper.setProps({ text: lines(10) })
      expect(el.scrollTop).toBe(100)
      await wrapper.setProps({ text: lines(30) })
      expect(el.scrollTop).toBe(500)
    })

    it('leaves a reader who has scrolled up alone, and resumes at the end', async () => {
      const wrapper = mountLog(20)
      const el = layout(wrapper)
      el.scrollTop = 120
      await wrapper.setProps({ text: lines(30) })
      expect(el.scrollTop).toBe(120)
      el.scrollTop = 500
      await wrapper.setProps({ text: lines(40) })
      expect(el.scrollTop).toBe(700)
    })

    it('counts a fraction of a pixel short of the end as the end', async () => {
      const wrapper = mountLog(20)
      const el = layout(wrapper)
      el.scrollTop = 299.4
      await wrapper.setProps({ text: lines(30) })
      expect(el.scrollTop).toBe(500)
    })

    it('does not scroll unless asked to follow', async () => {
      const wrapper = mountLog(5, false)
      const el = layout(wrapper)
      await wrapper.setProps({ text: lines(30) })
      expect(el.scrollTop).toBe(0)
    })

    it('starts at the end of a log that is already long', () => {
      const scrolledTo: number[] = []
      const proto = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTop')!
      const height = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollHeight')!
      Object.defineProperty(Element.prototype, 'scrollHeight', {
        configurable: true,
        get: () => 600,
      })
      Object.defineProperty(Element.prototype, 'scrollTop', {
        configurable: true,
        get: () => 0,
        set: (v: number) => scrolledTo.push(v),
      })
      try {
        mountLog(30)
        mountLog(30, false)
      } finally {
        Object.defineProperty(Element.prototype, 'scrollTop', proto)
        Object.defineProperty(Element.prototype, 'scrollHeight', height)
      }
      expect(scrolledTo).toEqual([600])
    })
  })
})
