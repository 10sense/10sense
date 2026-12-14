import { describe, expect, it } from 'vitest'
import { text } from '@shared/i18n/message'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createBootstrap } from 'bootstrap-vue-next'
import LoadErrorAlert from '../LoadErrorAlert.vue'
import CreateLink from '../CreateLink.vue'
import DetailList from '../DetailList.vue'
import ToolForm from '../ToolForm.vue'

async function plugins() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/')
  return [router, createBootstrap()]
}

describe('LoadErrorAlert', () => {
  it('shows the message and emits retry', async () => {
    const wrapper = mount(LoadErrorAlert, {
      props: { message: 'Failed to load' },
      global: { plugins: [createBootstrap()] },
    })
    expect(wrapper.text()).toContain('Failed to load')
    await wrapper.find('button').trigger('click')
    expect(wrapper.emitted('retry')).toHaveLength(1)
  })
})

describe('CreateLink', () => {
  it('links to the target with the slot as label', async () => {
    const wrapper = mount(CreateLink, {
      props: { to: '/routing/gateways/create' },
      slots: { default: 'Create new gateway' },
      global: { plugins: await plugins() },
    })
    const a = wrapper.find('a')
    expect(a.attributes('href')).toBe('/routing/gateways/create')
    expect(a.text()).toBe('Create new gateway')
    expect(wrapper.find('svg').attributes('aria-hidden')).toBe('true')
  })
})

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

describe('ToolForm', () => {
  const mountForm = (props: Record<string, unknown> = {}) =>
    mount(ToolForm, {
      props: { submitLabel: 'Start', busyLabel: 'Starting…', ...props },
      slots: { default: '<input aria-label="Host" />' },
      global: { plugins: [createBootstrap()] },
    })

  it('shows the fields and a submit button, emitting submit', async () => {
    const wrapper = mountForm()
    expect(wrapper.find('input').exists()).toBe(true)
    expect(wrapper.find('button[type=submit]').text()).toBe('Start')
    // BAlert keeps its element, hidden, while it has nothing to show.
    expect(wrapper.find('.alert:not([style*="display: none"])').exists()).toBe(false)
    await wrapper.find('form').trigger('submit')
    expect(wrapper.emitted('submit')).toHaveLength(1)
  })

  it('announces a summary when only field errors exist', () => {
    const wrapper = mountForm({ errors: { hostname: 'Required' } })
    expect(wrapper.find('.alert[role=alert]:not([style*="display: none"])').text()).toContain(
      'Some fields are not valid'
    )
    expect(
      mountForm({ errors: { a: 'x' }, error: [text('Boom')] })
        .find('.alert:not([style*="display: none"])')
        .text()
    ).toBe('Boom')
  })

  it('disables submit and says why while invalid', () => {
    const wrapper = mountForm({ invalid: true })
    expect(wrapper.find('button[type=submit]').attributes('disabled')).toBeDefined()
    expect(wrapper.find('[aria-label^="To run"]').exists()).toBe(true)
  })

  it('shows the busy label and disables the button while busy', () => {
    const button = mountForm({ busy: true }).find('button[type=submit]')
    expect(button.text()).toBe('Starting…')
    expect(button.attributes('disabled')).toBeDefined()
  })

  it('shows the error in a live region', () => {
    const wrapper = mountForm({ error: [text('Nope')] })
    expect(wrapper.find('.alert[role=alert]:not([style*="display: none"])').text()).toBe('Nope')
  })
})
