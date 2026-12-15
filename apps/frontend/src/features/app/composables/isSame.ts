/**
 * Whether a field's value is unchanged: arrays by their items, since the
 * forms replace an array rather than change it in place.
 */
export const isSame = (a: unknown, b: unknown) =>
  Array.isArray(a) && Array.isArray(b) ? a.join('\n') === b.join('\n') : a === b
