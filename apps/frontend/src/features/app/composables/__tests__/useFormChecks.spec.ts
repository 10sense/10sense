import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, inject, nextTick, ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { modelValidator } from '@/features/app/validation/formValidator'
import type { ModelValues } from '@/lib/model/wire'
import type { FieldMessages } from '@/store/slices/editor'
import { formChecksKey, useFormChecks, type FormChecksContext } from '../useFormChecks'

const validator = modelValidator(
  ['domain', 'port', 'ips'].map((key) => ({ key, kind: 'text' as const })),
  { domain: { required: true }, port: { type: 'PortField' } }
)

/** Mounts the checks, and a child that reads what they provide. */
function setup(
  saved: ModelValues,
  verify?: (form: ModelValues) => Promise<FieldMessages | null>,
  stored = false
) {
  const values = ref<ModelValues | null>({ ...saved })
  const validations = ref<Record<string, string>>({})
  let checks!: ReturnType<typeof useFormChecks<ModelValues>>
  let context!: FormChecksContext | undefined
  const Child = defineComponent({
    setup: () => ((context = inject(formChecksKey)), () => h('div')),
  })
  mount(
    defineComponent({
      setup: () => {
        checks = useFormChecks({
          values,
          saved,
          validator,
          verify: () => verify,
          validations,
          stored: () => stored,
        })
        return () => h(Child)
      },
    })
  )
  return { values, validations, checks, context: () => context! }
}

describe('useFormChecks', () => {
  it('is invalid while a field holds text it cannot take', () => {
    const { checks, context } = setup({ domain: 'lab', port: '53', ips: [] })
    expect(checks.invalid.value).toBe(false)
    context().hold('ips', true)
    context().hold('port', true)
    expect(checks.invalid.value).toBe(true)
    context().hold('ips', false)
    expect(checks.invalid.value).toBe(true)
    context().hold('port', false)
    expect(checks.invalid.value).toBe(false)
  })

  it("lets the form's own check win over the firewall's answer to a save", async () => {
    const { values, validations, checks, context } = setup({ domain: 'lab', port: '53', ips: [] })
    validations.value = { port: 'Rejected by the firewall.', domain: 'Taken.' }
    checks.markSubmitted()
    values.value = { ...values.value!, port: '70000' }
    await nextTick()
    expect(checks.errors.value).toEqual({
      domain: 'Taken.',
      port: 'Enter a port from 1 to 65535.',
    })
    expect(context().errorOf('domain')).toBe('Taken.')
    expect(checks.submitErrors.value).toEqual({ domain: 'Taken.' })
  })

  it("lets the firewall's check as the user types win over the form's own", async () => {
    vi.useFakeTimers()
    const verify = vi.fn(async () => ({ port: 'Port in use.' }))
    const { values, checks } = setup({ domain: 'lab', port: '53', ips: [] }, verify)
    values.value = { ...values.value!, port: '70000' }
    await vi.advanceTimersByTimeAsync(400)
    await flushPromises()
    expect(checks.errors.value.port).toBe('Port in use.')
    vi.useRealTimers()
  })

  it("shows a failing rule of the model, and leaves Save to the firewall's check", async () => {
    vi.useFakeTimers()
    const { values, checks } = setup({ domain: 'lab', port: '53', ips: [] }, async () => ({}))
    values.value = { ...values.value!, port: '70000' }
    await vi.advanceTimersByTimeAsync(400)
    await flushPromises()
    expect(checks.errors.value.port).toBe('Enter a port from 1 to 65535.')
    expect(checks.invalid.value).toBe(false)
    vi.useRealTimers()
  })

  it("lets the firewall's answer to a save win over a rule of the model, where it checks too", async () => {
    const never = () => new Promise<FieldMessages | null>(() => {})
    const { values, validations, checks } = setup({ domain: 'lab', port: '53', ips: [] }, never)
    values.value = { ...values.value!, port: '70000' }
    await nextTick()
    validations.value = { port: 'Rejected by the firewall.' }
    checks.markSubmitted()
    await nextTick()
    expect(checks.errors.value.port).toBe('Rejected by the firewall.')
  })

  it('does not count a rule of the model as holding the save, where the firewall checks too', async () => {
    const alone = setup({ domain: '', port: '70000', ips: [] })
    expect(alone.checks.holding.value.required).toEqual(['domain'])
    expect(Object.keys(alone.checks.holding.value.errors)).toEqual(['port'])

    const checked = setup({ domain: '', port: '70000', ips: [] }, async () => ({}))
    await flushPromises()
    expect(checked.checks.errors.value.port).toBeDefined()
    expect(checked.checks.holding.value).toEqual({ errors: {}, required: [] })
  })

  it('keeps Save disabled on a failing rule where the firewall does not check', async () => {
    const { values, checks } = setup({ domain: 'lab', port: '53', ips: [] })
    values.value = { ...values.value!, port: '70000' }
    await nextTick()
    expect(checks.invalid.value).toBe(true)
  })

  it('provides required and valid by field name', async () => {
    const { values, context } = setup({ domain: '', port: '53', ips: [] })
    expect(context().isRequired('domain')).toBe(true)
    expect(context().isRequired('port')).toBe(false)
    values.value = { ...values.value!, port: '80' }
    await nextTick()
    expect(context().isValid('port')).toBe(true)
  })

  it('is dirty while a field differs from the saved values, an array by its items', async () => {
    const { values, checks, context } = setup({ domain: 'lab', port: '53', ips: ['10.0.0.1'] })
    expect(checks.dirty.value).toBe(false)
    // The forms replace an array: the same items are no change.
    values.value = { ...values.value!, ips: ['10.0.0.1'] }
    expect(context().dirty.value).toBe(false)
    values.value = { ...values.value!, ips: ['10.0.0.2'] }
    expect(checks.dirty.value).toBe(true)
    values.value = null
    expect(checks.dirty.value).toBe(false)
  })

  it('is dirty while a field holds text it cannot take, until every field lets go', () => {
    const { values, checks, context } = setup({ domain: 'lab', port: '53', ips: [] })
    context().hold('ips', true)
    context().hold('port', true)
    expect(checks.dirty.value).toBe(true)
    context().hold('ips', false)
    expect(context().dirty.value).toBe(true)
    context().hold('port', false)
    expect(checks.dirty.value).toBe(false)
    // Without values there is nothing to edit.
    context().hold('port', true)
    values.value = null
    expect(checks.dirty.value).toBe(false)
  })

  it("keeps the firewall's message on an array replaced with the same items", async () => {
    const { values, validations, checks } = setup({ domain: 'lab', port: '53', ips: ['x'] })
    validations.value = { ips: 'Not an address.' }
    checks.markSubmitted()
    values.value = { ...values.value!, ips: ['x'] }
    await nextTick()
    expect(checks.errors.value.ips).toBe('Not an address.')
  })

  it('shows from the start why a stored record is refused', () => {
    const empty = { domain: '', port: '53', ips: [] }
    expect(setup(empty).checks.errors.value).toEqual({})
    expect(setup(empty, undefined, true).checks.errors.value).toEqual({ domain: 'Enter a value.' })
  })

  it('shows every message after an attempt to save, until the values go', async () => {
    const saved = { domain: '', port: '', ips: [] }
    const { values, checks, context } = setup(saved)
    expect(checks.attempted.value).toBe(false)
    context().reveal()
    expect(checks.attempted.value).toBe(true)
    expect(context().errorOf('domain')).toBe('Enter a value.')
    // It stays while another field is edited.
    values.value = { ...values.value!, port: '80' }
    await nextTick()
    expect(checks.errors.value).toEqual({ domain: 'Enter a value.' })

    values.value = null
    await nextTick()
    values.value = { ...saved }
    await nextTick()
    expect(checks.attempted.value).toBe(false)
    expect(checks.errors.value).toEqual({})
  })

  it('does not reveal a rule of the model that the firewall does not hold the save for', async () => {
    const { checks } = setup({ domain: '', port: '53', ips: [] }, async () => ({}), true)
    await flushPromises()
    checks.reveal()
    expect(checks.errors.value).toEqual({})
    expect(checks.required.value).toEqual(['domain'])
  })
})
