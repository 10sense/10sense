import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { focusFirstInvalid } from '../focusField'

afterEach(() => (document.body.innerHTML = ''))

/** Draws `html` and goes to its first invalid field; the id of what then has the focus. */
async function focusedIn(html: string) {
  document.body.innerHTML = html
  await focusFirstInvalid(document.body)
  return document.activeElement?.id
}

describe('focusFirstInvalid', () => {
  it('focuses the first invalid field in the order of the page', async () => {
    expect(
      await focusedIn(`
        <input id="valid" />
        <input id="also-valid" aria-invalid="false" />
        <button id="second" aria-invalid="true"></button>
        <input id="third" aria-invalid="true" />`)
    ).toBe('second')
  })

  it("focuses a group's first control, not its help button", async () => {
    expect(
      await focusedIn(`
        <fieldset id="group" tabindex="-1" aria-invalid="true">
          <button id="help"></button><input id="first" /><input id="last" />
        </fieldset>`)
    ).toBe('first')
  })

  it('focuses a group without controls itself', async () => {
    expect(
      await focusedIn(
        '<fieldset id="group" tabindex="-1" aria-invalid="true">No options</fieldset>'
      )
    ).toBe('group')
  })

  it('passes over a field that cannot take the focus', async () => {
    expect(
      await focusedIn(
        '<input id="off" aria-invalid="true" disabled /><input id="on" aria-invalid="true" />'
      )
    ).toBe('on')
  })

  it('leaves the focus where it is without an invalid field', async () => {
    document.body.innerHTML = '<div id="form"><input /></div><button id="save"></button>'
    document.getElementById('save')!.focus()
    await focusFirstInvalid(document.getElementById('form')!)
    expect(document.activeElement?.id).toBe('save')
  })

  it('focuses after what a change of tab does in the next frame', async () => {
    document.body.innerHTML = '<input id="field" aria-invalid="true" />'
    const hasFocus = () => document.activeElement?.id === 'field'
    const seen: boolean[] = []
    const focused = focusFirstInvalid(document.body)
    // As VWindow puts the scroll position back, asked for later than the focus.
    void nextTick(() => {
      seen.push(hasFocus())
      requestAnimationFrame(() => seen.push(hasFocus()))
    })
    await focused
    expect(seen).toEqual([false, false])
    expect(hasFocus()).toBe(true)
  })

  it('waits for what slides or opens, not for an endless animation', async () => {
    document.body.innerHTML = '<form id="form"><input id="field" aria-invalid="true" /></form>'
    const form = document.getElementById('form')!
    let finish!: () => void
    const animation = (endTime: number, finished: Promise<void>) => ({
      effect: { getComputedTiming: () => ({ endTime }) },
      finished,
    })
    const getAnimations = vi.fn(() => [
      animation(300, new Promise<void>((resolve) => (finish = resolve))),
      animation(Infinity, new Promise<void>(() => {})),
    ])
    Object.assign(form, { getAnimations })
    const focused = focusFirstInvalid(form)
    await vi.waitFor(() => expect(getAnimations).toHaveBeenCalledWith({ subtree: true }))
    expect(document.activeElement?.id).not.toBe('field')
    finish()
    await focused
    expect(document.activeElement?.id).toBe('field')
  })

  it('leaves the focus where the user puts it meanwhile', async () => {
    document.body.innerHTML =
      '<input id="start" /><input id="other" /><input id="field" aria-invalid="true" />'
    document.getElementById('start')!.focus()
    const focused = focusFirstInvalid(document.body)
    document.getElementById('other')!.focus()
    await focused
    expect(document.activeElement?.id).toBe('other')
  })

  it('goes to the field when what had the focus is gone', async () => {
    document.body.innerHTML = '<input id="start" /><input id="field" aria-invalid="true" />'
    document.getElementById('start')!.focus()
    const focused = focusFirstInvalid(document.body)
    document.getElementById('start')!.remove()
    await focused
    expect(document.activeElement?.id).toBe('field')
  })

  it('scrolls to the field it focuses, and to no other', async () => {
    document.body.innerHTML =
      '<input id="off" aria-invalid="true" disabled /><input id="on" aria-invalid="true" />'
    const scrolled: string[] = []
    for (const field of document.querySelectorAll('input')) {
      field.scrollIntoView = (options) => {
        expect(options).toEqual({ block: 'center' })
        scrolled.push(field.id)
      }
    }
    await focusFirstInvalid(document.body)
    expect(scrolled).toEqual(['on'])
  })
})
