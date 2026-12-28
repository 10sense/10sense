import type { TFunction } from 'i18next'
import { REPOSITORY } from '@/lib/repository'

/**
 * What a bug report says about where the bug is. The report is public: nothing
 * here may name the firewall, its addresses, its users or its records.
 */
export interface BugContext {
  /** The 10sense release. */
  app: string
  /** The OPNsense release; empty when not known. */
  opnsense: string
  /** The route's pattern (`/firewall/rules/:id`), never the URL, which can have a record's id. */
  page: string
  /** How this build reaches the firewall (`lib/mode`). */
  build: 'plugin' | 'multi' | 'single'
  browser: string
  /** The size of the window, in CSS pixels. */
  window: string
  theme: 'dark' | 'light'
  language: string
}

/** The facts, in the order they are listed. */
export const CONTEXT = [
  'app',
  'opnsense',
  'page',
  'build',
  'browser',
  'window',
  'theme',
  'language',
] as const satisfies (keyof BugContext)[]

/** The report to start from, in Markdown: headings to fill in, then the context that is known. */
export function reportText(context: BugContext, t: TFunction): string {
  const facts = CONTEXT.filter((key) => context[key]).map(
    (key) => `- ${t(`app.bug_report.context.${key}`, { value: context[key] })}`
  )
  return [
    `### ${t('app.bug_report.headings.happened')}`,
    '',
    '',
    `### ${t('app.bug_report.headings.steps')}`,
    '1. ',
    '',
    `### ${t('app.bug_report.headings.expected')}`,
    '',
    '',
    `### ${t('app.bug_report.headings.context')}`,
    ...facts,
  ].join('\n')
}

/**
 * GitHub's new-issue page with the title and the report filled in, to go on editing there.
 * The template (.github/ISSUE_TEMPLATE/bug_report.md) adds the labels: a `labels`
 * parameter is only for those who may set labels (404 for others). It is not an issue
 * form: GitHub undoes every edit, screenshots included, in a form's field that a link filled in.
 */
export function issueUrl(title: string, report: string): string {
  const query = new URLSearchParams({
    template: 'bug_report.md',
    title: title.trim(),
    body: report,
  })
  return `${REPOSITORY}/issues/new?${query}`
}

/** The longest title GitHub takes. */
export const MAX_TITLE = 256

const SIGN_IN = 'https://github.com/login?return_to='
/**
 * GitHub refuses longer URLs. Not documented: measured in December 2026, 6,900
 * characters worked and 7,100 did not.
 */
const MAX_URL = 6000

/** Whether GitHub takes the link, also from a user who has to sign in first: that encodes it once more. */
export const fitsGitHub = (url: string) =>
  SIGN_IN.length + encodeURIComponent(url).length <= MAX_URL
