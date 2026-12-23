import { describe, expect, it } from 'vitest'
import { datesText, fromDate, startOptions, stopOptions, toDate, weekdaysText } from '../calendar'

// Intl puts thin spaces around the dash of a range.
const plain = (text: string) => text.replace(/\s/g, ' ')

describe('weekdaysText', () => {
  it.each([
    [[1, 2, 3, 4, 5], 'Mon – Fri'],
    [[7], 'Sun'],
    [[5, 1, 3], 'Mon, Wed, Fri'],
    [[1, 2, 3, 6, 7], 'Mon – Wed, Sat – Sun'],
    [[], ''],
  ])('%j is "%s"', (days, text) => {
    expect(plain(weekdaysText(days))).toBe(text)
  })
})

describe('datesText', () => {
  it.each([
    [['12/26', '01/01', '12/25'], 'Jan 1, Dec 25 – 26'],
    [['01/31', '02/01'], 'Jan 31 – Feb 1'],
    [['02/28', '02/29', '03/01'], 'Feb 28 – Mar 1'],
    // The year starts again: not a run.
    [['12/31', '01/01'], 'Jan 1, Dec 31'],
  ])('%j is "%s"', (dates, text) => {
    expect(plain(datesText(dates))).toBe(text)
  })
})

it('turns dates of every year into calendar dates and back', () => {
  for (const date of ['01/01', '02/29', '12/31']) expect(fromDate(toDate(date))).toBe(date)
})

describe('the times to choose from', () => {
  const times = ['00:00', '08:00', '23:45', '23:59'].map((value) => ({ value, label: value }))
  const values = (options: { value: string }[]) => options.map(({ value }) => value)

  it('stops after the start only', () => {
    expect(values(stopOptions(times, '08:00'))).toEqual(['23:45', '23:59'])
  })
  it('starts only where there is a time left to stop at', () => {
    expect(values(startOptions(times))).toEqual(['00:00', '08:00', '23:45'])
  })
})
