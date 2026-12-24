import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import type { ModelValues } from '@/lib/modelForm'
import type { FieldMessages } from '@/store/slices/editor'
import { useRemoteChecks } from '../useRemoteChecks'

function withSetup<T>(setup: () => T): T {
  let result: T | undefined
  mount(defineComponent({ setup: () => ((result = setup()), () => h('div')) }))
  return result as T
}

/** A firewall whose answers the test releases one by one. */
function firewall() {
  const pending: { form: ModelValues; answer(messages: FieldMessages | null): void }[] = []
  const verify = vi.fn(
    (form: ModelValues) =>
      new Promise<FieldMessages | null>((resolve) => pending.push({ form, answer: resolve }))
  )
  return { verify, pending }
}

const settle = async () => {
  await nextTick()
  await vi.advanceTimersByTimeAsync(300)
}

describe('useRemoteChecks', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  const saved = { name: 'lan', networks: ['10.0.0.0/8'] }

  it('asks the firewall on load, then once the user stops typing', async () => {
    const { verify, pending } = firewall()
    const fresh = { name: '', networks: [] as string[] }
    const draft = ref<ModelValues | null>(null)
    const checks = withSetup(() => useRemoteChecks(draft, fresh, () => verify))
    draft.value = { ...fresh }
    await nextTick()
    expect(verify).toHaveBeenCalledOnce()
    pending[0]!.answer({ name: 'A value is required.', networks: 'A value is required.' })
    await nextTick()
    // Required, from the firewall's answer; not red before the user types.
    expect(checks.required.value).toEqual(['name', 'networks'])
    expect(checks.errors.value).toEqual({})
    expect(checks.invalid.value).toBe(true)

    draft.value = { ...draft.value, name: 'l' }
    draft.value = { ...draft.value, name: 'la' }
    await nextTick()
    await vi.advanceTimersByTimeAsync(299)
    expect(verify).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(1)
    expect(verify).toHaveBeenCalledTimes(2)
    expect(checks.checking.value).toBe(true)

    pending[1]!.answer({ networks: 'A value is required.' })
    await nextTick()
    expect(checks.checking.value).toBe(false)
    expect(checks.valid.value).toEqual(['name'])
    // Filled in, still marked.
    expect(checks.required.value).toEqual(['name', 'networks'])

    draft.value = { ...draft.value, networks: ['10.1.2.300/24'] }
    await settle()
    pending[2]!.answer({ networks: 'Please specify a one or more valid network segment.' })
    await nextTick()
    expect(checks.errors.value).toEqual({
      networks: 'Please specify a one or more valid network segment.',
    })
    expect(checks.required.value).toEqual(['name', 'networks'])
  })

  it('drops an answer that arrives after a newer change', async () => {
    const { verify, pending } = firewall()
    const draft = ref<ModelValues | null>({ ...saved })
    const checks = withSetup(() => useRemoteChecks(draft, saved, () => verify))
    draft.value = { ...saved, name: '' }
    await settle()
    draft.value = { ...saved, name: 'ok' }
    await settle()
    pending[1]!.answer({})
    pending[0]!.answer({ name: 'A value is required.' })
    await nextTick()
    expect(checks.errors.value).toEqual({})
    expect(checks.invalid.value).toBe(false)
  })

  it('keeps quiet about an empty field the user has not touched, but blocks Save', async () => {
    const { verify, pending } = firewall()
    const fresh = { name: '', networks: [] as string[] }
    const draft = ref<ModelValues | null>(null)
    const checks = withSetup(() => useRemoteChecks(draft, fresh, () => verify))
    draft.value = { ...fresh }
    await nextTick()
    pending[0]!.answer({ name: 'A value is required.', networks: 'A value is required.' })
    await nextTick()
    draft.value = { ...fresh, name: 'lan' }
    await settle()
    pending[1]!.answer({ networks: 'A value is required.' })
    await nextTick()
    expect(checks.errors.value).toEqual({})
    expect(checks.invalid.value).toBe(true)
  })

  it('holds back the message of an edited field until the firewall answers again', async () => {
    const { verify, pending } = firewall()
    const fresh = { name: '', networks: [] as string[] }
    const draft = ref<ModelValues | null>(null)
    const checks = withSetup(() => useRemoteChecks(draft, fresh, () => verify))
    draft.value = { ...fresh }
    await nextTick()
    pending[0]!.answer({ name: 'A value is required.', networks: 'A value is required.' })
    await nextTick()
    expect(checks.pending.value).toBe(false)

    // Typed in: the load answer is about the empty name, so it does not show.
    draft.value = { ...draft.value, name: 'lan' }
    await nextTick()
    expect(checks.errors.value).toEqual({})
    expect(checks.pending.value).toBe(true)
    await vi.advanceTimersByTimeAsync(300)
    expect(checks.pending.value).toBe(true)
    pending[1]!.answer({ name: 'Bad name.', networks: 'A value is required.' })
    await nextTick()
    expect(checks.pending.value).toBe(false)
    expect(checks.errors.value).toEqual({ name: 'Bad name.' })

    // Corrected: the old message goes at once, before the next answer.
    draft.value = { ...draft.value, name: 'lan2' }
    await nextTick()
    expect(checks.errors.value).toEqual({})
  })

  it('does not wait on a firewall that cannot check', async () => {
    const draft = ref<ModelValues | null>({ ...saved })
    const checks = withSetup(() => useRemoteChecks(draft, saved, () => undefined))
    draft.value = { ...saved, name: 'x' }
    await nextTick()
    expect(checks.pending.value).toBe(false)
  })

  it('shows at once what an edit to another field asks of an empty one', async () => {
    const { verify, pending } = firewall()
    const fresh = { subnet: '', ddns_forward_zone: '', ddns_dns_server: '' }
    const draft = ref<ModelValues | null>(null)
    const checks = withSetup(() => useRemoteChecks(draft, fresh, () => verify))
    draft.value = { ...fresh }
    await nextTick()
    pending[0]!.answer({ subnet: 'A value is required.' })
    await nextTick()

    draft.value = { ...draft.value, ddns_forward_zone: 'home.arpa.' }
    await settle()
    const both = 'Forward zone and DNS server must either both be set or left empty.'
    pending[1]!.answer({ subnet: 'A value is required.', ddns_dns_server: both })
    await nextTick()
    // The load check's message stays quiet; the new one shows on the empty field.
    expect(checks.errors.value).toEqual({ ddns_dns_server: both })
    // It wants a value now, so it is marked too.
    expect(checks.required.value).toEqual(['subnet', 'ddns_dns_server'])
  })

  it('falls back to the form when the firewall cannot check', async () => {
    const { verify, pending } = firewall()
    const draft = ref<ModelValues | null>({ ...saved })
    const checks = withSetup(() => useRemoteChecks(draft, saved, () => verify))
    draft.value = { ...saved, name: '' }
    await settle()
    pending[0]!.answer(null)
    await nextTick()
    expect(checks.invalid.value).toBe(false)

    // Without the request at all, nothing is asked.
    const other = ref<ModelValues | null>({ ...saved })
    const none = withSetup(() => useRemoteChecks(other, saved, () => undefined))
    other.value = { ...saved, name: 'x' }
    await settle()
    expect(verify).toHaveBeenCalledOnce()
    expect(none.checking.value).toBe(false)
    expect(none.invalid.value).toBe(false)
  })

  it('marks the required fields even when the user types before the answer on load', async () => {
    const { verify, pending } = firewall()
    const fresh = { name: '', networks: [] as string[] }
    const draft = ref<ModelValues | null>(null)
    const checks = withSetup(() => useRemoteChecks(draft, fresh, () => verify))
    draft.value = { ...fresh }
    await nextTick()
    draft.value = { ...draft.value, name: 'l' }
    await settle()
    expect(verify).toHaveBeenCalledTimes(2)
    // The answer on load arrives late: its messages are out of date, its baseline is not.
    pending[0]!.answer({ name: 'A value is required.', networks: 'A value is required.' })
    await nextTick()
    expect(checks.required.value).toEqual(['name', 'networks'])
    expect(checks.errors.value).toEqual({})
    pending[1]!.answer({ networks: 'A value is required.' })
    await nextTick()
    // Untouched and empty: marked, not red.
    expect(checks.errors.value).toEqual({})
    expect(checks.invalid.value).toBe(true)
  })

  it('leaves out the fields that do not apply', async () => {
    const { verify, pending } = firewall()
    const draft = ref<ModelValues | null>(null)
    const skipped = ref<string[]>(['networks'])
    const checks = withSetup(() =>
      useRemoteChecks(
        draft,
        saved,
        () => verify,
        () => skipped.value
      )
    )
    draft.value = { ...saved }
    await nextTick()
    pending[0]!.answer({})
    await nextTick()
    draft.value = { ...draft.value, networks: ['x'] }
    await settle()
    pending[1]!.answer({ networks: 'Invalid network.' })
    await nextTick()
    expect(checks.errors.value).toEqual({})
    expect(checks.invalid.value).toBe(false)
    skipped.value = []
    expect(checks.errors.value).toEqual({ networks: 'Invalid network.' })
    expect(checks.invalid.value).toBe(true)
  })

  it('takes the mark off an empty field that no longer needs a value', async () => {
    const { verify, pending } = firewall()
    const fresh = { reqid: '', connection_child: '', source: '' }
    const draft = ref<ModelValues | null>(null)
    const checks = withSetup(() => useRemoteChecks(draft, fresh, () => verify))
    draft.value = { ...fresh }
    await nextTick()
    const either = 'Either reqid or child must be set'
    pending[0]!.answer({ connection_child: either, source: 'A value is required.' })
    await nextTick()
    expect(checks.required.value).toEqual(['connection_child', 'source'])

    draft.value = { ...draft.value, reqid: '1' }
    await settle()
    pending[1]!.answer({ source: 'A value is required.' })
    await nextTick()
    expect(checks.required.value).toEqual(['source'])

    draft.value = { ...draft.value, reqid: '' }
    await settle()
    pending[2]!.answer({ connection_child: either, source: 'A value is required.' })
    await nextTick()
    expect(checks.required.value).toEqual(['source', 'connection_child'])
  })

  it('keeps the marks when the firewall cannot check', async () => {
    const { verify, pending } = firewall()
    const fresh = { name: '' }
    const draft = ref<ModelValues | null>(null)
    const checks = withSetup(() => useRemoteChecks(draft, fresh, () => verify))
    draft.value = { ...fresh }
    await nextTick()
    pending[0]!.answer({ name: 'A value is required.' })
    await nextTick()
    draft.value = { name: '', other: 'x' }
    await settle()
    pending[1]!.answer(null)
    await nextTick()
    expect(checks.required.value).toEqual(['name'])
  })

  it('lets the newer answer decide the marks when the one on load arrives after it', async () => {
    const { verify, pending } = firewall()
    const fresh = { reqid: '', connection_child: '', source: '' }
    const draft = ref<ModelValues | null>(null)
    const checks = withSetup(() => useRemoteChecks(draft, fresh, () => verify))
    draft.value = { ...fresh }
    await nextTick()
    draft.value = { ...draft.value, reqid: '1', source: '10.0.0.0/8' }
    await settle()
    pending[1]!.answer({})
    await nextTick()
    pending[0]!.answer({ connection_child: 'Either.', source: 'A value is required.' })
    await nextTick()
    expect(checks.required.value).toEqual(['source'])
  })

  it('names the skipped fields it refuses, also by an item, and counts neither', async () => {
    const { verify, pending } = firewall()
    const draft = ref<ModelValues | null>(null)
    const checks = withSetup(() =>
      useRemoteChecks(
        draft,
        saved,
        () => verify,
        () => ['networks', 'name']
      )
    )
    draft.value = { ...saved }
    await nextTick()
    expect(checks.skippedInvalid.value).toEqual([])
    pending[0]!.answer({ 'networks.0': 'Invalid network.', networks: 'Invalid.' })
    await nextTick()
    expect(checks.skippedInvalid.value).toEqual(['networks'])
    expect(checks.errors.value).toEqual({})
    expect(checks.invalid.value).toBe(false)
  })
})
