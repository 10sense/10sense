import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { useSshKeysStore } from '../sshKeyStore'

const alice =
  'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIK53jGCdYSYeSkH0x9itotWggzS/Z2eRvo5Z76vz55vs alice@laptop'
const bob =
  'ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABAQCbcUcpxEpEUBuyULjzutFaUHTQo1mQZbkBl6VMFmU5fNFlsUycqL06uZzT6DhiAcD/rTwINSvuqwfUsW/DNuf7m4RtzzzsxTmkPkZUbdPEeZuMe6fWYoi9qxwUm+Av2BJtkgF2yQ7aKosXJFL665GKMHSR2EiERtRpjYIzq+SXNsc4bUfJCJfcjH/yDTOmuQy3kqb5ZnLjAxSYg+Wc4VyKGA2zrhAv8JZwuyGGLnO3GJZOIJF7N1PmQWAf+IdPgOxr5fEaqq6N22B/7EoQbZD55dkOPwT7R7XfksPA21tnHKnTnSso1dr5mdRrcvFhFLomSCrNwIFGKu2LStDwje1b bob@desk'

beforeEach(() => setActivePinia(createPinia()))
afterEach(() => void vi.unstubAllGlobals())

const clipboard = (readText: () => Promise<string>) =>
  vi.stubGlobal('navigator', { clipboard: { readText } })

describe('useSshKeysStore', () => {
  it('adds the draft to the keys', () => {
    const store = useSshKeysStore()
    const keys = ref(`${alice}\n`)
    store.edit(bob)
    expect(store.add(keys)).toBeNull()
    expect(keys.value).toBe(`${alice}\n${bob}`)
    expect(store.draft).toBe('')
  })

  it('leaves what it refuses in the input, with why', () => {
    const store = useSshKeysStore()
    const keys = ref(alice)
    store.edit('nonsense')
    expect(store.add(keys)).toBe('invalid')
    store.edit(alice)
    expect(store.add(keys)).toBe('duplicate')
    expect(store.draft).toBe(alice)
    expect(keys.value).toBe(alice)
  })

  it('takes a paste of several lines, and leaves one line to the input', () => {
    const store = useSshKeysStore()
    const keys = ref('')
    expect(store.paste(keys, alice)).toBe(false)
    expect(store.paste(keys, `${alice}\nnonsense\n${bob}`)).toBe(true)
    expect(keys.value).toBe(`${alice}\n${bob}`)
    expect(store.status).toBe('invalid')
  })

  it('lists the keys with their place in the text', () => {
    const listed = useSshKeysStore().list(`# mine\n${alice}\n\nbroken`)
    expect(listed.map(({ index, text }) => [index, text])).toEqual([
      [1, alice],
      [3, 'broken'],
    ])
  })

  it('removes the line at the index', () => {
    const keys = ref(`# mine\n${alice}\n${bob}`)
    useSshKeysStore().remove(keys, 1)
    expect(keys.value).toBe(`# mine\n${bob}`)
  })

  it('says that the clipboard could not be read', async () => {
    clipboard(() => Promise.reject(new Error('denied')))
    const store = useSshKeysStore()
    await store.pasteClipboard(ref(''))
    expect(store.status).toBe('unreadable')
  })

  it('drops what the clipboard gives after a reset', async () => {
    let answer!: (text: string) => void
    clipboard(() => new Promise((resolve) => (answer = resolve)))
    const store = useSshKeysStore()
    const keys = ref('')
    const pasting = store.pasteClipboard(keys)
    store.reset()
    answer(alice)
    await pasting
    expect(keys.value).toBe('')
  })
})
