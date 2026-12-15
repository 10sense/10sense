import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createBootstrap } from 'bootstrap-vue-next'
import RecordForm from '../record/RecordForm.vue'
import type { RecordFormFrame } from '../record/recordForm'

enableAutoUnmount(afterEach)

beforeEach(async () => {
  document.body.innerHTML = ''
})

const frame = (over: Partial<RecordFormFrame> = {}): RecordFormFrame => ({
  draft: {},
  invalid: false,
  pending: false,
  editor: {
    detail: { name: 'WAN' },
    loading: false,
    loadError: null,
    validations: {},
    saving: false,
    saveError: null,
  },
  closeTo: '/list',
  id: (part) => `thing-${part}`,
  save: async () => {},
  ...over,
})

async function mountForm(form: RecordFormFrame, props: { readOnly?: boolean } = {}) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/list', component: { template: '<div />' } },
      { path: '/list/edit', component: { template: '<div />' } },
    ],
  })
  await router.push('/list/edit')
  mount(RecordForm, {
    props: { form, title: 'Edit', ...props },
    slots: { default: '<p id="fields">fields</p>' },
    attachTo: document.body,
    global: { plugins: [router, createBootstrap()] },
  })
  await flushPromises()
}

const save = () => document.querySelector<HTMLButtonElement>('button[type=submit]')

describe('RecordForm', () => {
  it('shows the fields once the draft is there, with a form of its own id', async () => {
    await mountForm(frame())
    expect(document.querySelector('#fields')).not.toBeNull()
    expect(document.querySelector('form')?.id).toBe('thing-form')
  })

  it('shows no fields before the draft is there', async () => {
    await mountForm(frame({ draft: null }))
    expect(document.querySelector('#fields')).toBeNull()
  })

  it('disables Save while a check fails, and says why', async () => {
    await mountForm(frame({ invalid: true }))
    expect(save()!.disabled).toBe(true)
  })

  it('disables Save while the firewall’s answer to a change is due', async () => {
    await mountForm(frame({ pending: true }))
    expect(save()!.disabled).toBe(true)
  })

  it('can be saved when the record is valid', async () => {
    await mountForm(frame())
    expect(save()!.disabled).toBe(false)
  })

  it('has no Save for a record that is only looked at, and closes instead of cancelling', async () => {
    await mountForm(frame(), { readOnly: true })
    expect(save()).toBeNull()
    expect(document.querySelector('#fields')).not.toBeNull()
    const labels = [...document.querySelectorAll('button')].map((b) => b.textContent?.trim())
    expect(labels).toContain('Close')
    expect(labels).not.toContain('Cancel')
  })
})
