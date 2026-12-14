import { describe, expect, it } from 'vitest'
import { parseKeyFile } from '../keyFile'

const parsed = { key: 'ab+/C=', secret: 'de/+F=' }

describe('parseKeyFile', () => {
  it.each([
    ['the file as downloaded', 'key=ab+/C=\nsecret=de/+F=\n'],
    ['Windows line endings', 'key=ab+/C=\r\nsecret=de/+F=\r\n'],
    ['surrounding blank lines and spaces', '\n  key=ab+/C=  \n  secret=de/+F=\n\n'],
    ['the lines swapped', 'secret=de/+F=\nkey=ab+/C='],
  ])('reads %s', (_, text) => {
    expect(parseKeyFile(text)).toEqual(parsed)
  })

  it.each([
    ['nothing', ''],
    ['only a key', 'key=abc'],
    ['an empty secret', 'key=abc\nsecret='],
    ['two keys', 'key=abc\nkey=def'],
    ['an extra line', 'key=abc\nsecret=def\nfoo'],
    ['lines without =', 'keyx\nsecretx'],
    ['a space inside a value', 'key=a bc\nsecret=def'],
    ['both on one line', 'key=abc secret=def'],
    ['bare values', 'abc\ndef'],
  ])('rejects %s', (_, text) => {
    expect(parseKeyFile(text)).toBeNull()
  })
})
