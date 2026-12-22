/**
 * The dashboard's rows: every tile is a whole number of rows high, set by its
 * type (registry `rows`) or by the user resizing it, and never by its content,
 * so a tile keeps its height while its data loads and the grid does not move.
 *
 * Upstream stores heights in pixels (its grid's rows are one pixel high), and
 * its GUI reads the same layout: heights are converted where they leave and
 * enter the store, which keeps upstream's pixels.
 */

/** The grid's cell height: about the frame's padding and title. */
export const ROW_HEIGHT = '4rem'

/** The height of a type that names none. */
export const DEFAULT_ROWS = 4

/** The least height of a tile: its title and one row of content. */
export const MIN_ROWS = 2

/** The rows that come closest to a height upstream stored, but not fewer than `min`. */
export function toRows(pixels: number, rowPixels: number, min = MIN_ROWS): number {
  return Math.max(min, Math.round(pixels / rowPixels))
}

/** The height upstream stores for `rows` rows. */
export function toPixels(rows: number, rowPixels: number): number {
  return Math.round(rows * rowPixels)
}
