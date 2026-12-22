import DOMPurify from 'dompurify'

/** Text, lists and links: what release notes hold. */
export const TEXT_TAGS = ['a', 'b', 'br', 'code', 'em', 'i', 'li', 'ol', 'p', 'pre', 'strong', 'ul']

/** What markdown writes besides: headings, quotes, rules, struck text and tables. */
export const MARKDOWN_TAGS = [
  ...TEXT_TAGS,
  'blockquote',
  'del',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'hr',
  'table',
  'tbody',
  'td',
  'th',
  'thead',
  'tr',
]

/**
 * Keeps the markup of `tags` (links by their `href` only) and drops anything
 * that could run or load, for HTML that is not ours to trust.
 */
export function safeHtml(html: string, tags: string[] = TEXT_TAGS) {
  // An inert template: nothing in it loads or runs.
  const box = document.createElement('template')
  box.innerHTML = DOMPurify.sanitize(html, { ALLOWED_TAGS: tags, ALLOWED_ATTR: ['href'] })
  // Links leave the app, in a new tab, without telling the page where from.
  for (const link of box.content.querySelectorAll('a')) {
    link.setAttribute('target', '_blank')
    link.setAttribute('rel', 'noopener noreferrer')
  }
  return box.innerHTML
}

/** The text of HTML, its markup dropped, read without loading or running anything. */
export function htmlText(html: string) {
  return new DOMParser().parseFromString(html, 'text/html').body.textContent?.trim() ?? ''
}
