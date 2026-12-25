import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import type { Pinia } from 'pinia'
import type { Component } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

/** The list that both drawers close to. */
export const list = '/interfaces/point-to-point'

/** Mounts a drawer at its route, `<path>/edit/<id>` or `<path>/create`. */
export async function openDrawer(
  drawer: Component,
  pinia: Pinia,
  path: string,
  id?: string
): Promise<{ path: () => string; wrapper: VueWrapper }> {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(id ? `${path}/edit/${id}` : `${path}/create`)
  const wrapper = mount(drawer, {
    props: { id },
    attachTo: document.body,
    global: { plugins: [pinia, router] },
  })
  await flushPromises()
  return { path: () => router.currentRoute.value.path, wrapper }
}

export const $ = <E extends Element = HTMLElement>(selector: string) =>
  document.body.querySelector<E>(selector)
export const all = (selector: string) => [...document.body.querySelectorAll<HTMLElement>(selector)]
export const text = (el: Element | null | undefined) => el?.textContent?.trim()
export const sections = () => all('.section-card h3').map(text)
export const labels = () =>
  all('.detail-drawer input:not([type=hidden])').map((control) =>
    text((control as HTMLInputElement).labels?.[0])
  )
export const button = (name: string) =>
  all('button').find((b): b is HTMLButtonElement => text(b) === name) as
    | HTMLButtonElement
    | undefined

/** The fields of a drawer, by the prefix of their ids: `ppp` or `modem`. */
export function fields(prefix: string) {
  const input = (name: string) => $<HTMLInputElement>(`#${prefix}-${name}`)

  async function type(name: string, value: string) {
    const control = input(name)!
    control.value = value
    control.dispatchEvent(new Event('input', { bubbles: true }))
    await flushPromises()
  }
  /** The options of a list. */
  async function choices(name: string) {
    input(name)!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    await flushPromises()
    return all('[role=option]').map(text)
  }
  /** Chooses an option of a list by its label's start; again unchooses it, in a multiple one. */
  async function choose(name: string, label: string) {
    input(name)!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    await flushPromises()
    all('[role=option]')
      .find((option) => text(option)?.startsWith(label))!
      .click()
    await flushPromises()
  }
  async function closeList() {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()
  }
  return { input, type, choices, choose, closeList }
}
