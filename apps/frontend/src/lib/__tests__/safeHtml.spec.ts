import { describe, expect, it } from 'vitest'
import { MARKDOWN_TAGS, htmlText, safeHtml } from '../safeHtml'

describe('safeHtml', () => {
  it('keeps text, lists and links, and drops the rest', () => {
    expect(
      safeHtml('<p onclick="x()">A <b>b</b></p><h2>T</h2><script>x()</script><ul><li>i</li></ul>')
    ).toBe('<p>A <b>b</b></p>T<ul><li>i</li></ul>')
  })

  it('keeps the tags it is given', () => {
    expect(
      safeHtml('<h2>T</h2><table><tbody><tr><td>c</td></tr></tbody></table>', MARKDOWN_TAGS)
    ).toBe('<h2>T</h2><table><tbody><tr><td>c</td></tr></tbody></table>')
  })

  it('opens links in a new tab without a referrer, and drops script links', () => {
    expect(
      safeHtml('<a href="https://example.org" title="t">x</a><a href="javascript:x()">y</a>')
    ).toBe(
      '<a href="https://example.org" target="_blank" rel="noopener noreferrer">x</a>' +
        '<a target="_blank" rel="noopener noreferrer">y</a>'
    )
  })
})

describe('htmlText', () => {
  it('is the text of the HTML, nothing loaded', () => {
    expect(htmlText(' <p>Now <b>faster</b>.</p><img src=x onerror="x()"> ')).toBe('Now faster.')
  })
})
