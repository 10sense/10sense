import { describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick, ref, type Component } from 'vue'
import { mount } from '@vue/test-utils'
import RowCard from '../RowCard.vue'
import { useRowCard } from '../useRowCard'

interface Row {
  id: string
  name: string
}

function mountTable() {
  const rows = ref<Row[]>([
    { id: 'a', name: 'Alpha' },
    { id: 'b', name: 'Beta' },
  ])
  const Host = defineComponent({
    components: { RowCard: RowCard as unknown as Component },
    setup: () => ({
      rows,
      card: useRowCard(
        (r: Row) => r.id,
        () => rows.value
      ),
    }),
    template: `
      <table><tbody>
        <tr v-for="row in rows" :key="row.id" v-bind="card.rowAttrs(row)">
          <td role="rowheader"><a href="#" :aria-describedby="card.describedBy(row)">{{ row.name }}</a></td>
        </tr>
      </tbody></table>
      <RowCard v-slot="{ row }" :card="card"><p>details of {{ row.name }}</p></RowCard>`,
  })
  return { wrapper: mount(Host, { attachTo: document.body }), rows }
}

describe('useRowCard and RowCard', () => {
  it('opens on keyboard focus only and describes the link', async () => {
    const { wrapper } = mountTable()
    const link = wrapper.findAll('a')[1]!
    // jsdom has no keyboard-focus heuristic, so :focus-visible is stubbed.
    const matches = vi.spyOn(link.element, 'matches').mockReturnValue(false)
    await link.trigger('focusin')
    expect(link.attributes('aria-describedby')).toBeUndefined()

    matches.mockReturnValue(true)
    await link.trigger('focusin')
    await vi.waitFor(() => expect(document.body.textContent).toContain('details of Beta'))
    expect(link.attributes('aria-describedby')).toBeTruthy()
    wrapper.unmount()
  })

  it('closes on Escape and when the rows change', async () => {
    const { wrapper, rows } = mountTable()
    const link = wrapper.findAll('a')[0]!
    vi.spyOn(link.element, 'matches').mockReturnValue(true)
    await link.trigger('focusin')
    expect(link.attributes('aria-describedby')).toBeTruthy()

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()
    expect(link.attributes('aria-describedby')).toBeUndefined()

    await link.trigger('focusin')
    rows.value = [...rows.value]
    await nextTick()
    expect(link.attributes('aria-describedby')).toBeUndefined()
    wrapper.unmount()
  })
})
