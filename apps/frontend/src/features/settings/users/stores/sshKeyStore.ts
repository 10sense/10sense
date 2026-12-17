import { ref, type Ref } from 'vue'
import { defineStore } from 'pinia'
import { isListed, parseSshKey, readSshKeys } from '../sshKeys'

/**
 * Why something was not added: a line that is no public key, a key that is there
 * already, or a clipboard that could not be read.
 */
export type SshKeyStatus = 'invalid' | 'duplicate' | 'unreadable'

/** An input drops line breaks, which would join several keys into one. */
const isSeveral = (text: string) => /[\r\n]/.test(text.trim())

/**
 * Editing the authorized keys of the user in the drawer. The keys themselves stay
 * in the user's form: each action that changes them takes them as `keys`, one
 * key per line. `reset()` when the input goes.
 */
export const useSshKeysStore = defineStore('settings/sshKeys', () => {
  /** What is in the input. */
  const draft = ref('')
  /** Null when nothing was refused. */
  const status = ref<SshKeyStatus | null>(null)
  /** Counts the resets: a clipboard read that ends after one is dropped. */
  let visit = 0

  /**
   * The lines to show, each with its index in the text, which `remove` takes, and
   * an `id` that stays when other lines are removed.
   */
  function list(keys: string) {
    const seen = new Map<string, number>()
    return readSshKeys(keys)
      .map((line, index) => {
        const nth = seen.get(line.text) ?? 0
        seen.set(line.text, nth + 1)
        return { ...line, index, id: `${nth}:${line.text}` }
      })
      .filter(isListed)
  }

  function edit(value: string) {
    draft.value = value
    status.value = null
  }

  /**
   * Appends the keys among `entries` and reports the first one that is refused, with
   * why. The draft is left alone: only `add` moves a refused line into it.
   */
  function append(keys: Ref<string>, entries: string[]) {
    const known = new Set(readSshKeys(keys.value).map((line) => line.key?.blob))
    const added: string[] = []
    let refused: { line: string; status: SshKeyStatus } | undefined
    for (const line of entries.map((entry) => entry.trim()).filter(Boolean)) {
      const key = parseSshKey(line)
      if (!key) {
        refused ??= { line, status: 'invalid' }
      } else if (known.has(key.blob)) {
        refused ??= { line, status: 'duplicate' }
      } else {
        known.add(key.blob)
        added.push(line)
      }
    }
    if (added.length) {
      keys.value = [keys.value.replace(/[\r\n]+$/, ''), ...added].filter(Boolean).join('\n')
    }
    status.value = refused?.status ?? null
    return refused
  }

  /** Adds what is in the input; a line that is refused stays there, with why. */
  function add(keys: Ref<string>) {
    const refused = append(keys, [draft.value])
    draft.value = refused?.line ?? ''
    return status.value
  }

  /**
   * Adds a pasted text of several lines at once. Returns false for a single line,
   * which the input takes by itself.
   */
  function paste(keys: Ref<string>, text: string) {
    if (!isSeveral(text)) return false
    append(keys, text.split(/[\r\n]+/))
    return true
  }

  /** Adds the key or keys of the clipboard; the draft stays as it is. */
  async function pasteClipboard(keys: Ref<string>) {
    const current = visit
    let text: string
    try {
      text = (await navigator.clipboard.readText()).trim()
    } catch {
      if (current === visit) status.value = 'unreadable'
      return
    }
    if (current === visit && text) append(keys, text.split(/[\r\n]+/))
  }

  /** `index` is that of the line in the text. */
  function remove(keys: Ref<string>, index: number) {
    keys.value = readSshKeys(keys.value)
      .filter((_, i) => i !== index)
      .map((line) => line.text)
      .join('\n')
  }

  function reset() {
    visit++
    edit('')
  }

  return { draft, status, list, edit, add, paste, pasteClipboard, remove, reset }
})
