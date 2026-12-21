import { describe, expect, it } from 'vitest'
import { msg } from '@shared/i18n/message'
import { showsOn, splitRejection } from '../rejection'

const form = { username: '', localip: ['10.0.0.1', ''] }

describe('showsOn', () => {
  it('places a message on a field, or on an item of a list field', () => {
    expect(showsOn(form, 'username')).toBe(true)
    expect(showsOn(form, 'localip.1')).toBe(true)
    expect(showsOn(form, 'username.1')).toBe(false)
    expect(showsOn(form, 'vpnid')).toBe(false)
  })
})

describe('splitRejection', () => {
  const rejected = msg('errors.apply')

  it('keeps the messages of the fields and their items, and says the others', () => {
    const { validations, error } = splitRejection(form, rejected, {
      validations: { 'localip.1': 'Required.', vpnid: 'Taken.' },
    })
    expect(validations).toEqual({ 'localip.1': 'Required.' })
    expect(error).toEqual([rejected, msg('errors.field', { field: 'vpnid', message: 'Taken.' })])
  })
})
