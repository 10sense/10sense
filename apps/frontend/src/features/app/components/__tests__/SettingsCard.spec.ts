import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { defineComponent, type Component } from 'vue'
import TextField from '@/features/app/components/form/TextField.vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SettingsCard from '../SettingsCard.vue'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'

enableAutoUnmount(afterEach)

const apiNotice = 'OPNsense has no API for this yet'

/** A card as a tab writes it. */
function mountCard(template: string) {
  return mount(
    defineComponent({
      components: {
        SettingsCard,
        TextField,
        CheckField,
        MultiSelectField: MultiSelectField as Component,
        ConfirmingButton,
      },
      setup: () => ({ options: [{ value: 'a', label: 'A' }] }),
      template,
    }),
    { attachTo: document.body }
  )
}

const described = (el: Element) =>
  (el.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent?.trim())
    .join(' ')

const field = '<TextField id="f" label="Files" model-value="31" />'

describe('SettingsCard', () => {
  it('is a fieldset named by its heading, the box under it', () => {
    const wrapper = mountCard(`<SettingsCard title="Local logging">${field}</SettingsCard>`)
    const card = wrapper.element as HTMLElement
    expect(card.tagName).toBe('FIELDSET')
    const heading = wrapper.get('h2')
    expect(card.firstElementChild).toBe(heading.element)
    expect(heading.text()).toBe('Local logging')
    expect(wrapper.attributes('aria-labelledby')).toBe(heading.attributes('id'))
    expect(wrapper.find('legend').exists()).toBe(false)
    expect(wrapper.get('.v-card').text()).toContain('Files')
    expect(wrapper.attributes('disabled')).toBeUndefined()
  })

  it('is the same fieldset without fields', () => {
    const wrapper = mountCard(
      `<SettingsCard title="Versions"><template #info>26.1</template></SettingsCard>`
    )
    expect(wrapper.element.tagName).toBe('FIELDSET')
    const heading = wrapper.get('h2')
    expect(heading.text()).toBe('Versions')
    expect(wrapper.attributes('aria-labelledby')).toBe(heading.attributes('id'))
    expect(wrapper.text()).toContain('26.1')
    expect(wrapper.attributes('aria-describedby')).toBeUndefined()
  })

  it('describes the card with its description', () => {
    const wrapper = mountCard(
      `<SettingsCard title="Lock" description="Updates skip it.">${field}</SettingsCard>`
    )
    expect(described(wrapper.element)).toBe('Updates skip it.')
  })

  it('shows title, description, notice, info, fields and actions in that order', () => {
    const wrapper = mountCard(`
      <SettingsCard title="one" description="two">
        <template #actions>six</template>
        five
        <template #info>four</template>
        <template #notice>three</template>
      </SettingsCard>`)
    expect(wrapper.text()).toMatch(/one\s*two\s*three\s*four\s*five\s*six/)
  })

  it('marks a danger card by more than colour', () => {
    const plain = mountCard(`<SettingsCard title="Defaults" />`)
    expect(plain.find('[role=img]').exists()).toBe(false)
    const danger = mountCard(`<SettingsCard title="Defaults" danger />`)
    const mark = danger.get('h2 [role=img]')
    expect(mark.attributes('aria-label')).toBe('Danger')
    expect(danger.get('h2').text()).toBe('Defaults')
  })

  it('disables every control in a disabled card and says why', () => {
    const wrapper = mountCard(`
      <SettingsCard title="Retention" disabled>
        ${field}
        <CheckField id="c" label="Encrypt" :model-value="false" />
        <MultiSelectField id="m" label="Levels" :options="options" :model-value="[]" />
        <template #actions><ConfirmingButton>Run</ConfirmingButton></template>
      </SettingsCard>`)
    const controls = wrapper.findAll('input, button')
    expect(controls).toHaveLength(4)
    for (const control of controls) expect(control.element.matches(':disabled')).toBe(true)
    expect(described(wrapper.element)).toContain(apiNotice)
  })

  it('disables the actions of a disabled card without fields', () => {
    const wrapper = mountCard(`
      <SettingsCard title="Restore" disabled>
        <template #actions><ConfirmingButton>Choose file</ConfirmingButton></template>
      </SettingsCard>`)
    expect(wrapper.get('button').element.matches(':disabled')).toBe(true)
    expect(described(wrapper.element)).toContain(apiNotice)
  })

  it('shows no API notice in an enabled card', () => {
    expect(mountCard(`<SettingsCard title="x">${field}</SettingsCard>`).text()).not.toContain(
      apiNotice
    )
  })
})
