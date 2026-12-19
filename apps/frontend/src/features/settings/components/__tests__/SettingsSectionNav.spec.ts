import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import SettingsSectionNav from '../SettingsSectionNav.vue'

let wrapper: VueWrapper

async function open(path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:path(.*)', component: { template: '<div />' } }],
  })
  await router.push(path)
  wrapper = mount(SettingsSectionNav, { global: { plugins: [router] } })
}

afterEach(() => wrapper.unmount())

describe('SettingsSectionNav', () => {
  it('lists the pages under their headings', async () => {
    await open('/settings/general/identity')
    const groups = wrapper.findAll('.nav-group').map((group) => ({
      heading: group.get('.v-list-subheader').text(),
      items: group.findAll('a').map((a) => [a.text(), a.attributes('href')]),
    }))
    expect(groups).toEqual([
      {
        heading: 'System',
        items: [
          ['General', '/settings/general'],
          ['Management access', '/settings/management'],
          ['Hardware', '/settings/hardware'],
          ['Logging', '/settings/logging'],
          ['High availability', '/settings/high-availability'],
        ],
      },
      {
        heading: 'Security',
        items: [
          ['Users', '/settings/users'],
          ['Authentication', '/settings/authentication'],
          ['Certificates', '/settings/certificates'],
        ],
      },
      {
        heading: 'Maintenance',
        items: [
          ['Firmware', '/settings/updates'],
          ['Backup & recovery', '/settings/backup'],
          ['Scheduled tasks', '/settings/scheduled-tasks'],
        ],
      },
      {
        heading: 'Diagnostics',
        items: [
          ['Activity', '/settings/activity'],
          ['Crash reports', '/settings/crash-reports'],
        ],
      },
    ])
  })

  it('marks the page of the open drawer as current', async () => {
    await open('/settings/hardware/tunables/edit/net.inet.ip.redirect')
    const current = wrapper.findAll('a[aria-current="page"]')
    expect(current.map((a) => a.text())).toEqual(['Hardware'])
  })
})
