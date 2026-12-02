import type { VueWrapper } from '@vue/test-utils'
import type { DirectDependencyHealthResult } from '#shared/types/dependency-analysis'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { nextTick, shallowRef } from 'vue'
import DependencyList from '~/components/DepsStats/DependencyList.vue'

const { mockUseDirectDependencyHealth } = vi.hoisted(() => ({
  mockUseDirectDependencyHealth: vi.fn(),
}))

mockNuxtImport('useDirectDependencyHealth', () => mockUseDirectDependencyHealth)

function vulnerableFoo(total: number): DirectDependencyHealthResult['vulnerable'] {
  return {
    foo: {
      name: 'foo',
      version: '1.0.0',
      counts: { total, critical: 0, high: 1, moderate: total - 1, low: 0 },
    },
  }
}

const deprecated: DirectDependencyHealthResult['deprecated'] = {
  bar: { name: 'bar', version: '1.0.0', message: 'use baz' },
}

describe('DepsStatsDependencyList', () => {
  let wrapper: VueWrapper | undefined
  const health = shallowRef<DirectDependencyHealthResult>({ vulnerable: {}, deprecated: {} })

  beforeEach(() => {
    health.value = { vulnerable: vulnerableFoo(2), deprecated }
    mockUseDirectDependencyHealth.mockReturnValue({ health, requestHealth: vi.fn() })
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
    useSettings().settings.value.securitySources = { osv: true, socket: true }
  })

  async function mountList() {
    wrapper = await mountSuspended(DependencyList, {
      props: {
        dependencies: [
          {
            name: 'foo',
            range: '^1.0.0',
            packageName: 'foo',
            category: 'dependencies',
            nonRegistry: false,
          },
          {
            name: 'bar',
            range: '^1.0.0',
            packageName: 'bar',
            category: 'dependencies',
            nonRegistry: false,
          },
        ],
        selectedName: null,
      },
    })
    return wrapper
  }

  function fooRow(w: VueWrapper) {
    return w.get('li[data-package-name="foo"]')
  }

  function barRow(w: VueWrapper) {
    return w.get('li[data-package-name="bar"]')
  }

  function vulnLink(w: VueWrapper) {
    return fooRow(w).find('a:has(.i-lucide\\:shield-alert)')
  }

  function deprecatedLink(w: VueWrapper) {
    return barRow(w).find('a:has(.i-lucide\\:octagon-alert)')
  }

  function vulnSrOnlyCount(w: VueWrapper) {
    return fooRow(w)
      .findAll('.sr-only')
      .filter(el => /vulnerabilit/.test(el.text()))
  }

  it('shows OSV vulnerability counts when the OSV source is enabled', async () => {
    useSettings().settings.value.securitySources.osv = true
    const w = await mountList()

    expect(vulnLink(w).exists()).toBe(true)
    expect(vulnSrOnlyCount(w)).toHaveLength(1)
  })

  it('hides OSV vulnerability counts but keeps deprecation when the OSV source is disabled', async () => {
    const { settings } = useSettings()
    settings.value.securitySources.osv = true
    const w = await mountList()
    expect(vulnLink(w).exists()).toBe(true)

    settings.value.securitySources.osv = false
    await nextTick()

    expect(vulnLink(w).exists()).toBe(false)
    expect(vulnSrOnlyCount(w)).toHaveLength(0)
    expect(deprecatedLink(w).exists()).toBe(true)
  })

  it('keeps results that arrive after OSV was disabled hidden', async () => {
    useSettings().settings.value.securitySources.osv = false
    const w = await mountList()

    health.value = { vulnerable: vulnerableFoo(3), deprecated }
    await nextTick()

    expect(vulnLink(w).exists()).toBe(false)
    expect(vulnSrOnlyCount(w)).toHaveLength(0)
    expect(deprecatedLink(w).exists()).toBe(true)
  })
})
