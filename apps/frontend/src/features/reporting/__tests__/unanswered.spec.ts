import { expect, it } from 'vitest'
import { ref } from 'vue'
import { unansweredIn } from '../unanswered'

it('has nothing for a source that failed, or had not answered when another one failed', () => {
  const tabError = ref<unknown>(null)
  const unanswered = unansweredIn(tabError)
  expect(unanswered({ data: null, error: null })).toBe(false)
  expect(unanswered({ data: [], error: 'failed' })).toBe(true)
  tabError.value = 'failed'
  expect(unanswered({ data: null, error: null })).toBe(true)
  expect(unanswered({ data: [], error: null })).toBe(false)
})
