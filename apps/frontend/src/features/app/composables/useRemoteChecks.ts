import { computed, onScopeDispose, ref, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'
import type { FieldMessages } from '@/store/slices/editor'
import { useMessage } from '@/lib/useMessage'
import { isSame } from './isSame'

const isEmpty = (value: unknown) =>
  value === undefined || value === '' || (Array.isArray(value) && value.length === 0)

/** The field a message is about; one on an item of a list field has the key `<field>.<index>`. */
const fieldOf = (values: Record<string, unknown>, key: string) =>
  Object.hasOwn(values, key) ? key : key.replace(/\.\d+$/, '')

/** The value a message is about: a field's, or one item's of a list field, `<field>.<index>`. */
function valueAt(values: Record<string, unknown>, key: string): unknown {
  if (Object.hasOwn(values, key)) return values[key]
  const item = /^(.+)\.(\d+)$/.exec(key)
  const list = item ? values[item[1]!] : undefined
  return Array.isArray(list) ? list[Number(item![2])] : undefined
}

/**
 * The firewall's own checks of a form (`EditorSlice.verify`): once a record
 * has loaded, then after `delay` ms without a change, the draft goes to the
 * firewall, which checks it as saving would and saves nothing. An answer that
 * arrives after a newer change is dropped.
 *
 * The answer to the first check sets the baseline: a message that an empty
 * field has then shows only once the user changes the field, as in
 * `useLiveChecks`. Any other message shows at once, such as one that an edit to
 * another field caused (a forward zone needs a DNS server).
 *
 * An empty field with a message is `required`, and its marker says so. Each
 * answer decides that anew for the empty fields, as an edit to another field can
 * change it (one of two must be set); a filled one keeps its marker. `valid`
 * lists the changed fields the firewall's last answer accepts. `invalid` is
 * true while that answer has a message, to keep Save disabled.
 *
 * A message shows only while its field holds the value the firewall judged:
 * once the user edits it, it waits for the next answer rather than show one
 * about the old value. `pending` is true from an edit until that answer, so
 * Save waits for it too.
 *
 * Messages on the fields `skip` names, those that do not apply to the draft,
 * count for nothing: they neither show nor keep Save disabled. `skippedInvalid`
 * names those fields, for the save to leave their values out. A message on one
 * item of a list field, `<field>.<index>`, is about that item's value.
 */
export function useRemoteChecks<F extends object>(
  draft: Ref<F | null>,
  /** The values as loaded or saved, to tell what changed. */
  saved: MaybeRefOrGetter<F | null | undefined>,
  verify: () => ((form: F) => Promise<FieldMessages | null>) | undefined,
  skip: () => readonly string[] = () => [],
  delay = 300
) {
  const { render } = useMessage()
  const messages = ref<FieldMessages>({})
  const checking = ref(false)
  /** A change waits for its answer: from the edit until the firewall's reply. */
  const pending = ref(false)
  /** The values the last answer judged: a message shows only while its field keeps them. */
  const answered = ref<Record<string, unknown>>({})
  /** The answer to the check on load. */
  const initial = ref<FieldMessages>({})
  /** Fields that were empty with a message when last empty: the firewall wants a value. */
  const wanted = ref<string[]>([])
  let timer: ReturnType<typeof setTimeout> | undefined
  /** Counts the requests and the drafts, so that a late answer is dropped. */
  let latest = 0
  /** Counts the records: the answer on load sets the baseline of its own record only. */
  let record = 0

  function forget() {
    clearTimeout(timer)
    latest++
    record++
    messages.value = {}
    checking.value = false
    pending.value = false
    answered.value = {}
    initial.value = {}
    wanted.value = []
  }

  /** Updates `wanted` from an answer about `values`. */
  function mark(values: Record<string, unknown>, answer: FieldMessages) {
    wanted.value = [...new Set([...wanted.value, ...Object.keys(answer)])].filter((field) =>
      isEmpty(valueAt(values, field)) ? Object.hasOwn(answer, field) : wanted.value.includes(field)
    )
  }

  async function check(form: F, first = false) {
    const run = verify()
    if (!run) {
      pending.value = false
      return
    }
    const call = ++latest
    const of = record
    // A copy: the draft changes on, and the answer is about these values.
    const sent = JSON.parse(JSON.stringify(form)) as Record<string, unknown>
    checking.value = true
    const answer = await run(form)
    // The baseline holds for the record as loaded, even when the user has
    // typed since: only its messages are then out of date.
    if (first && of === record) {
      initial.value = answer ?? {}
      mark(sent, initial.value)
      // A newer answer that came before this one still decides.
      if (Object.keys(answered.value).length > 0) mark(answered.value, messages.value)
    }
    if (call !== latest) return
    checking.value = false
    pending.value = false
    // Unable to check: the form's own checks and saving remain.
    messages.value = answer ?? {}
    answered.value = sent
    if (answer) mark(sent, answer)
  }

  watch(
    draft,
    (form, before) => {
      if (!form) return forget()
      clearTimeout(timer)
      latest++
      pending.value = verify() !== undefined
      // A record that has just loaded is checked at once: its required fields.
      if (!before) void check(form, true)
      else timer = setTimeout(() => void check(form), delay)
    },
    { deep: true }
  )
  onScopeDispose(forget)

  const changed = (field: string) => {
    const now = (draft.value ?? {}) as Record<string, unknown>
    const then = (toValue(saved) ?? {}) as Record<string, unknown>
    return !isSame(valueAt(now, field), valueAt(then, field))
  }

  /** A message the field already had on load: "a value is required", in practice. */
  const asLoaded = (field: string, message: FieldMessages[string]) =>
    JSON.stringify(initial.value[field]) === JSON.stringify(message)

  const isSkipped = (key: string) =>
    skip().includes(fieldOf((draft.value ?? {}) as Record<string, unknown>, key))

  /** The messages on fields that apply to the draft. */
  const applying = computed(
    () =>
      Object.fromEntries(
        Object.entries(messages.value).filter(([key]) => !isSkipped(key))
      ) as FieldMessages
  )

  /** The fields that do not apply and whose value the firewall refuses. */
  const skippedInvalid = computed(() => {
    const values = (draft.value ?? {}) as Record<string, unknown>
    const refused = Object.keys(messages.value).filter(isSkipped)
    return [...new Set(refused.map((key) => fieldOf(values, key)))]
  })

  const errors = computed(() => {
    const now = (draft.value ?? {}) as Record<string, unknown>
    const shown: Record<string, string> = {}
    for (const [field, message] of Object.entries(applying.value)) {
      // Edited since it was checked: the message may no longer hold.
      if (!isSame(valueAt(now, field), valueAt(answered.value, field))) continue
      if (changed(field) || !isEmpty(valueAt(now, field)) || !asLoaded(field, message)) {
        shown[field] = typeof message === 'string' ? message : render(message)
      }
    }
    return shown
  })

  /** They stay marked once filled in, as required fields do. */
  const required = computed(() => wanted.value.filter((field) => !isSkipped(field)))

  const valid = computed(() =>
    pending.value
      ? []
      : Object.keys(draft.value ?? {}).filter(
          (field) => changed(field) && applying.value[field] === undefined
        )
  )

  const invalid = computed(() => Object.keys(applying.value).length > 0)

  return { errors, required, valid, invalid, skippedInvalid, pending, checking }
}
