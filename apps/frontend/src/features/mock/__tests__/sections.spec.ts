import { describe, expect, it } from 'vitest'
import { servicesSection } from '../services'
import { mockRowId, type MockCard, type MockView } from '../types'

const views: [string, MockView][] = servicesSection.groups
  .flatMap((group) => group.pages)
  .filter((page) => !page.implemented)
  .flatMap((page): [string, MockView][] =>
    page.tabs
      ? page.tabs.filter((tab) => !tab.implemented).map((tab) => [`${page.id}/${tab.id}`, tab])
      : [[page.id, page]]
  )

/** Their rows have nothing more to show. */
const withoutDrawer: string[] = []

/** Drawers key their cards by title. */
function expectCards(cards: MockCard[]) {
  expect(cards.length).toBeGreaterThan(0)
  const titles = cards.map((card) => card.title)
  expect(new Set(titles).size).toBe(titles.length)
}

// `fill` throws for a sample value that does not fit its form, so drawing up
// every drawer checks the sample data against the fields.
describe('the Services mock-ups', () => {
  it.each(views)('%s has content, and a drawer for every row', (name, view) => {
    expect(view.table ?? view.cards).toBeDefined()
    if (view.cards) expectCards(view.cards)
    if (view.create) expectCards(view.createDrawer?.() ?? [])

    const rows = view.table?.rows ?? []
    const ids = rows.map((row) => mockRowId(view, row))
    expect(new Set(ids).size).toBe(ids.length)
    for (const row of rows) {
      expect(row.length).toBeGreaterThanOrEqual(view.table!.columns.length)
      if (!withoutDrawer.includes(name)) expectCards(view.drawer?.(row) ?? [])
    }
  })
})
