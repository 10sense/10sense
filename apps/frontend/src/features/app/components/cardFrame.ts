import type { InjectionKey } from 'vue'

/**
 * What a `SectionCard` is in, which sets its heading: a page has an h1 and
 * large h2 cards, a drawer an h2 title and small h3 cards. A page by default;
 * the drawer's frame (`DetailDrawer`) provides its own.
 */
export type CardFrame = 'page' | 'drawer'

export const cardFrameKey: InjectionKey<CardFrame> = Symbol('cardFrame')
