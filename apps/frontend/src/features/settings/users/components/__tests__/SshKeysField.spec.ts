import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import SshKeysField from '../SshKeysField.vue'

enableAutoUnmount(afterEach)
afterEach(() => void vi.unstubAllGlobals())

const alice =
  'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIK53jGCdYSYeSkH0x9itotWggzS/Z2eRvo5Z76vz55vs alice@laptop'
const bob =
  'ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABAQCbcUcpxEpEUBuyULjzutFaUHTQo1mQZbkBl6VMFmU5fNFlsUycqL06uZzT6DhiAcD/rTwINSvuqwfUsW/DNuf7m4RtzzzsxTmkPkZUbdPEeZuMe6fWYoi9qxwUm+Av2BJtkgF2yQ7aKosXJFL665GKMHSR2EiERtRpjYIzq+SXNsc4bUfJCJfcjH/yDTOmuQy3kqb5ZnLjAxSYg+Wc4VyKGA2zrhAv8JZwuyGGLnO3GJZOIJF7N1PmQWAf+IdPgOxr5fEaqq6N22B/7EoQbZD55dkOPwT7R7XfksPA21tnHKnTnSso1dr5mdRrcvFhFLomSCrNwIFGKu2LStDwje1b bob@desk'

function open(value: string) {
  const wrapper = mount(SshKeysField, {
    attachTo: document.body,
    global: { plugins: [createPinia()] },
    props: {
      id: 'keys',
      label: 'Authorized keys',
      modelValue: value,
      'onUpdate:modelValue': (next: string) => void wrapper.setProps({ modelValue: next }),
    },
  })
  return wrapper
}

type Wrapper = ReturnType<typeof open>
const value = (wrapper: Wrapper) => wrapper.props('modelValue')
/** The text shown, without the screen-reader label of a copyable line. */
const shown = (element: Element) => {
  const copy = element.cloneNode(true) as Element
  copy.querySelectorAll('.d-sr-only').forEach((node) => node.remove())
  return copy.textContent?.trim() ?? ''
}
const titles = (wrapper: Wrapper) =>
  wrapper.findAll('.v-list-item-title').map((title) => shown(title.element))
const input = (wrapper: Wrapper) => wrapper.get<HTMLInputElement>('#keys')
const removeButton = (wrapper: Wrapper, name: string) =>
  wrapper.get(`[aria-label="Remove key ${name}"]`)

async function remove(wrapper: Wrapper, name: string) {
  await removeButton(wrapper, name).trigger('click')
}

describe('SshKeysField', () => {
  it('lists each key with its comment and fingerprint', () => {
    const wrapper = open(`${alice}\n${bob}\n`)
    expect(titles(wrapper)).toEqual(['alice@laptop', 'bob@desk'])
    expect(wrapper.text()).toContain('98:f8:6b:aa:f1:79:7e:9e:4c:d3:df:36:67:62:3c:dc')
    expect(wrapper.text()).toContain('14:b5:c8:5f:4e:e1:64:58:0a:11:f0:08:43:f2:4e:1b')
  })

  it('copies a name or fingerprint on a click', () => {
    const copyable = open(alice).findAll('button.copyable')
    expect(copyable.map((button) => button.find('.text').text())).toEqual([
      'alice@laptop',
      '98:f8:6b:aa:f1:79:7e:9e:4c:d3:df:36:67:62:3c:dc',
    ])
  })

  it('says that there are none', () => {
    expect(open('').text()).toContain('No keys yet.')
  })

  it('removes one key and keeps the other lines', async () => {
    const wrapper = open(`# mine\n${alice}\n${bob}`)
    await remove(wrapper, 'alice@laptop')
    expect(value(wrapper)).toBe(`# mine\n${bob}`)
    // It fades out first.
    await vi.waitFor(() => expect(titles(wrapper)).toEqual(['bob@desk']))
  })

  it('shows a line that is no key, which can be removed', async () => {
    const wrapper = open('broken')
    expect(titles(wrapper)).toEqual(['Not a valid SSH public key'])
    await remove(wrapper, 'broken')
    expect(value(wrapper)).toBe('')
  })

  it('adds a key on Enter and clears the input', async () => {
    const wrapper = open(`${alice}\n`)
    await input(wrapper).setValue(`  ${bob}  `)
    await input(wrapper).trigger('keydown', { key: 'Enter' })
    expect(value(wrapper)).toBe(`${alice}\n${bob}`)
    expect(input(wrapper).element.value).toBe('')
  })

  it('adds the key left in the input when the focus leaves it', async () => {
    const wrapper = open('')
    await input(wrapper).setValue(alice)
    await input(wrapper).trigger('blur')
    expect(value(wrapper)).toBe(alice)
  })

  it('keeps and explains what it does not add', async () => {
    const wrapper = open(alice)
    for (const [typed, message] of [
      ['nonsense', 'Not a valid SSH public key'],
      [alice.replace('alice@laptop', 'other'), 'This key is already in the list.'],
    ] as const) {
      await input(wrapper).setValue(typed)
      await input(wrapper).trigger('keydown', { key: 'Enter' })
      expect(input(wrapper).element.value).toBe(typed)
      expect(wrapper.get('#keys-error').text()).toBe(message)
      expect(input(wrapper).attributes('aria-invalid')).toBe('true')
    }
    expect(value(wrapper)).toBe(alice)
  })

  it('adds every key of a paste with several lines', async () => {
    const wrapper = open('')
    await input(wrapper).trigger('paste', {
      clipboardData: { getData: () => `${alice}\n${bob}\n` },
    })
    expect(titles(wrapper)).toEqual(['alice@laptop', 'bob@desk'])
  })

  const clipboard = (readText: () => Promise<string>) =>
    vi.stubGlobal('navigator', { ...navigator, clipboard: { readText } })
  const pasteButton = '[aria-label="Paste from clipboard"]'

  it('adds the key of the clipboard', async () => {
    clipboard(async () => `${alice}\n`)
    const wrapper = open('')
    await wrapper.get(pasteButton).trigger('click')
    await flushPromises()
    expect(titles(wrapper)).toEqual(['alice@laptop'])
    expect(value(wrapper)).toBe(alice)
    expect(input(wrapper).element.value).toBe('')
  })

  it('keeps the draft when the clipboard key is added', async () => {
    clipboard(async () => `${bob}\n`)
    const wrapper = open('')
    await input(wrapper).setValue('half typed')
    await wrapper.get(pasteButton).trigger('click')
    await flushPromises()
    expect(titles(wrapper)).toEqual(['bob@desk'])
    expect(input(wrapper).element.value).toBe('half typed')
  })

  it('keeps the draft and says why when the clipboard key is already listed', async () => {
    clipboard(async () => `${alice}\n`)
    const wrapper = open(alice)
    await input(wrapper).setValue('half typed')
    await wrapper.get(pasteButton).trigger('click')
    await flushPromises()
    expect(input(wrapper).element.value).toBe('half typed')
    expect(wrapper.get('#keys-error').text()).toBe('This key is already in the list.')
  })

  it('says that the clipboard could not be read', async () => {
    clipboard(() => Promise.reject(new Error('denied')))
    const wrapper = open('')
    await wrapper.get(pasteButton).trigger('click')
    await flushPromises()
    expect(wrapper.get('#keys-error').text()).toBe('Could not read the clipboard.')
  })

  it('has no paste button without a clipboard', () => {
    vi.stubGlobal('navigator', { ...navigator, clipboard: undefined })
    expect(open('').find(pasteButton).exists()).toBe(false)
  })

  it('starts with an empty input, also after another one', async () => {
    const pinia = createPinia()
    const mounted = () =>
      mount(SshKeysField, {
        global: { plugins: [pinia] },
        props: { id: 'keys', label: 'Authorized keys', modelValue: '' },
      })
    const first = mounted()
    await first.get('#keys').setValue('nonsense')
    await first.get('#keys').trigger('keydown', { key: 'Enter' })
    first.unmount()
    const next = mounted()
    expect(next.get<HTMLInputElement>('#keys').element.value).toBe('')
    expect(next.find('#keys-error').exists()).toBe(false)
  })
})
