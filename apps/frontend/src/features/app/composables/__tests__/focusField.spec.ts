import { afterEach, describe, expect, it } from 'vitest'
import { focusFirstInvalid } from '../focusField'

afterEach(() => (document.body.innerHTML = ''))

/** Draws `html` and goes to its first invalid field; the id of what then has the focus. */
function focusedIn(html: string) {
  document.body.innerHTML = html
  focusFirstInvalid(document.body)
  return document.activeElement?.id
}

describe('focusFirstInvalid', () => {
  it('focuses the first invalid field in the order of the page', () => {
    expect(
      focusedIn(`
        <input id="valid" />
        <input id="also-valid" aria-invalid="false" />
        <button id="second" aria-invalid="true"></button>
        <input id="third" aria-invalid="true" />`)
    ).toBe('second')
  })

  it("focuses a group's first control, not its help button", () => {
    expect(
      focusedIn(`
        <fieldset id="group" tabindex="-1" aria-invalid="true">
          <button id="help"></button><input id="first" /><input id="last" />
        </fieldset>`)
    ).toBe('first')
  })

  it('focuses a group without controls itself', () => {
    expect(
      focusedIn('<fieldset id="group" tabindex="-1" aria-invalid="true">No options</fieldset>')
    ).toBe('group')
  })

  it('passes over a field that cannot take the focus', () => {
    expect(
      focusedIn(
        '<input id="off" aria-invalid="true" disabled /><input id="on" aria-invalid="true" />'
      )
    ).toBe('on')
  })

  it('leaves the focus where it is without an invalid field', () => {
    document.body.innerHTML = '<div id="form"><input /></div><button id="save"></button>'
    document.getElementById('save')!.focus()
    focusFirstInvalid(document.getElementById('form')!)
    expect(document.activeElement?.id).toBe('save')
  })
})
