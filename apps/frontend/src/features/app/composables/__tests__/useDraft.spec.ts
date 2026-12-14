import { describe, expect, it } from 'vitest'
import { defineComponent, ref, h } from 'vue'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useDraft } from '../useDraft'
import { useCurrentId } from '../useCurrentId'

describe('useDraft', () => {
  it('seeds once from the source and ignores later changes', () => {
    const source = ref<{ a: string } | null>(null)
    const { draft } = useDraft(source)
    expect(draft.value).toBeNull()
    source.value = { a: '1' }
    return Promise.resolve()
      .then(() => {
        expect(draft.value).toEqual({ a: '1' })
        expect(draft.value).not.toBe(source.value)
        draft.value!.a = 'edited'
        source.value = { a: '2' }
      })
      .then(() => {
        expect(draft.value).toEqual({ a: 'edited' })
      })
  })

  it('seeds immediately when the source already has a value; reset re-seeds', () => {
    const source = ref({ a: '1' })
    const { draft, reset } = useDraft(source)
    expect(draft.value).toEqual({ a: '1' })
    draft.value!.a = 'x'
    source.value = { a: '3' }
    reset()
    expect(draft.value).toEqual({ a: '3' })
  })
})

describe('useCurrentId', () => {
  it('is the id param or null', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: { template: '<div />' } },
        { path: '/edit/:id', component: { template: '<div />' } },
      ],
    })
    await router.push('/')
    let id!: ReturnType<typeof useCurrentId>
    mount(
      defineComponent({
        setup() {
          id = useCurrentId()
          return () => h('div')
        },
      }),
      { global: { plugins: [router] } }
    )
    expect(id.value).toBeNull()
    await router.push('/edit/abc')
    expect(id.value).toBe('abc')
  })
})
