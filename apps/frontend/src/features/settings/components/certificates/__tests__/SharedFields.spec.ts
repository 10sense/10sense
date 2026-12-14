import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { defineComponent, h, reactive, type Component } from 'vue'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { createBootstrap } from 'bootstrap-vue-next'
import KeyFields from '../KeyFields.vue'
import SigningFields from '../SigningFields.vue'
import SubjectInfo from '../SubjectInfo.vue'
import { info, labels, newForm, options } from './helpers'

enableAutoUnmount(afterEach)

beforeEach(() => void (document.body.innerHTML = ''))

const base = 'settings.certificates.authorities' as const

/** Mounts a form part on a form that it edits in place. */
const mountPart = (component: Component, props: Record<string, unknown>) =>
  mount(
    defineComponent({
      render: () =>
        h(component, {
          modelValue: reactive(newForm()),
          idPrefix: 'thing',
          textBase: base,
          errors: {},
          ...props,
        }),
    }),
    { attachTo: document.body, global: { plugins: [createBootstrap()] } }
  )

describe('KeyFields', () => {
  it('is the key type and the digest, and nothing about who signs', () => {
    mountPart(KeyFields, { keyTypes: options.key_type, digests: options.digest })
    expect(labels()).toEqual(['Key type', 'Digest Algorithm'])
    expect(document.getElementById('thing-key_type')).not.toBeNull()
  })
})

describe('SigningFields', () => {
  it('is the issuer and the lifetime, and nothing about the key', () => {
    mountPart(SigningFields, { issuers: options.caref })
    expect(labels()).toEqual(['Issuer', 'Lifetime (days)'])
    expect(document.getElementById('thing-caref')).not.toBeNull()
  })
})

describe('SubjectInfo', () => {
  const subject = {
    commonname: 'Web',
    country: 'NL',
    state: '',
    city: 'Utrecht',
    organization: '',
    organizationalunit: '',
    email: '',
  }

  it('shows the subject read-only, with what the caller adds', () => {
    mount(SubjectInfo, {
      props: { textBase: base, subject, extra: [['Alternative Names', 'web.example.org']] },
      attachTo: document.body,
      global: { plugins: [createBootstrap()] },
    })
    expect(document.querySelector('h2, legend')?.textContent?.trim()).toBe('Subject')
    expect(info()).toEqual([
      ['Common Name', 'Web'],
      ['Country Code', 'NL'],
      ['State or Province', '–'],
      ['City', 'Utrecht'],
      ['Organization', '–'],
      ['Organizational Unit', '–'],
      ['Email Address', '–'],
      ['Alternative Names', 'web.example.org'],
    ])
  })
})
