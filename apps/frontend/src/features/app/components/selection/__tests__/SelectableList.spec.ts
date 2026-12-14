import { describe, expect, it } from 'vitest'
import { defineComponent, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { selectionSlice } from '@/store/slices'
import SelectableList from '../SelectableList.vue'
import SelectAll from '../SelectAll.vue'
import SelectItem from '../SelectItem.vue'

const rows = ref([{ id: 'a' }, { id: 'b' }])

function mountList() {
  const selection = selectionSlice(rows, (r) => r.id)
  selection.start()
  const Host = defineComponent({
    components: { SelectableList, SelectAll, SelectItem },
    setup: () => ({ selection, rows }),
    template: `
      <SelectableList v-slot="{ toggle, checkboxId }" :selection="selection" id-prefix="thing">
        <SelectAll label="Select all things" />
        <p v-for="row in rows" :key="row.id">
          <SelectItem :item="row.id" />
          <label :for="checkboxId(row.id)">{{ row.id }}</label>
          <button type="button" @click="toggle(row.id)">toggle</button>
        </p>
      </SelectableList>`,
  })
  return { wrapper: mount(Host, { attachTo: document.body }), selection }
}

describe('SelectableList', () => {
  it('ties the item checkboxes to their labels', () => {
    const { wrapper } = mountList()
    const label = wrapper.find('label[for="thing-select-a"]')
    expect(label.exists()).toBe(true)
    expect(wrapper.find('#thing-select-a').exists()).toBe(true)
    wrapper.unmount()
  })

  it('selects items and shows the select-all state', async () => {
    const { wrapper, selection } = mountList()
    const all = wrapper.find<HTMLInputElement>('input[aria-label="Select all things"]')
    await wrapper.findAll('button')[0]!.trigger('click')
    expect(selection.ids).toEqual(['a'])
    expect(all.element.indeterminate).toBe(true)

    await wrapper.find('#thing-select-b').setValue(true)
    expect(selection.ids).toEqual(['a', 'b'])
    expect(all.element.checked).toBe(true)

    await all.setValue(false)
    expect(selection.ids).toEqual([])
    wrapper.unmount()
  })
})
