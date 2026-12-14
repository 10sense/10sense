import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createBootstrap } from 'bootstrap-vue-next'
import TextAreaField from '../TextAreaField.vue'

const mountField = (props: Partial<InstanceType<typeof TextAreaField>['$props']> = {}) =>
  mount(TextAreaField, {
    props: { id: 'user-keys', label: 'Authorized keys', modelValue: 'ssh-ed25519 AAAA', ...props },
    global: { plugins: [createBootstrap()] },
  })
const textarea = (field: ReturnType<typeof mountField>) => field.find('textarea')

describe('TextAreaField', () => {
  it('is labelled and edits the model', async () => {
    const field = mountField()
    expect(field.find('label').attributes('for')).toBe('user-keys')
    expect(field.find('label').text()).toBe('Authorized keys')
    expect(textarea(field).attributes('id')).toBe('user-keys')
    expect(textarea(field).element.value).toBe('ssh-ed25519 AAAA')
    await textarea(field).setValue('a\nb')
    expect(field.emitted('update:modelValue')).toEqual([['a\nb']])
  })

  it('is described by nothing without a help text or an error', () => {
    const field = mountField()
    expect(textarea(field).attributes('aria-describedby')).toBeUndefined()
    expect(textarea(field).attributes('aria-invalid')).toBeUndefined()
  })

  it('is described by its help text and its error', () => {
    const field = mountField({ help: 'One key per line.', error: 'Not a key.' })
    const texts = textarea(field)
      .attributes('aria-describedby')!
      .split(' ')
      .map((id) => field.find(`[id="${id}"]`).text())
    expect(texts).toEqual(['One key per line.', 'Not a key.'])
    expect(textarea(field).attributes('aria-invalid')).toBe('true')
  })

  it('can be read-only, with a placeholder and a number of rows', () => {
    const attributes = textarea(
      mountField({ readonly: true, placeholder: 'PEM', rows: 8 })
    ).attributes()
    expect(attributes).toHaveProperty('readonly')
    expect(attributes).toMatchObject({ placeholder: 'PEM', rows: '8' })
  })

  it('shows keys in a fixed-width font without spell checking', () => {
    expect(textarea(mountField()).classes()).not.toContain('font-monospace')
    expect(textarea(mountField()).attributes('spellcheck')).toBeUndefined()
    const keys = textarea(mountField({ monospace: true }))
    expect(keys.classes()).toContain('font-monospace')
    expect(keys.attributes('spellcheck')).toBe('false')
  })
})
