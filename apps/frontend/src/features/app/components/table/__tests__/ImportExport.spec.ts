import { expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { text } from '@shared/i18n/message'
import { actionSlice } from '@/store/slices'
import { recordToasts } from '@/tests/toasts'
import ImportExport from '../ImportExport.vue'

it('reports a failed export and import in toasts, as it shows no errors itself', async () => {
  const { errors } = recordToasts()
  const wrapper = mount(ImportExport, {
    props: {
      exporter: actionSlice<[]>({ failed: text('Not exported.'), run: async () => [] }),
      importer: actionSlice<[content: string]>({
        failed: text('Not imported.'),
        run: async (content) => [text(`Refused: ${content}`)],
      }),
    },
  })
  await wrapper.get('button[aria-label="Export as CSV"]').trigger('click')
  await flushPromises()
  expect(errors()).toEqual(['Not exported.'])

  const input = wrapper.get<HTMLInputElement>('input[type=file]')
  Object.defineProperty(input.element, 'files', { value: [{ text: async () => 'a,b' }] })
  await input.trigger('change')
  await flushPromises()
  expect(errors()).toEqual(['Not exported.', 'Not imported. Refused: a,b'])
  wrapper.unmount()
})

it('disables both while they are unavailable, and says why where it is known', async () => {
  const wrapper = mount(ImportExport, {
    props: {
      exporter: actionSlice<[]>({ failed: text('Not exported.'), run: async () => [] }),
      importer: actionSlice<[content: string]>({
        failed: text('Not imported.'),
        run: async () => [],
      }),
    },
  })
  const state = () =>
    wrapper
      .findAll('button')
      .map((button) => [
        button.attributes('disabled') !== undefined,
        button.element.closest('[tabindex="0"]')?.getAttribute('aria-label'),
      ])
  expect(state()).toEqual([
    [false, undefined],
    [false, undefined],
  ])
  await wrapper.setProps({ unavailable: true })
  expect(state()).toEqual([
    [true, undefined],
    [true, undefined],
  ])
  await wrapper.setProps({ hint: 'Too old.' })
  expect(state()).toEqual([
    [true, 'Too old.'],
    [true, 'Too old.'],
  ])
  wrapper.unmount()
})
