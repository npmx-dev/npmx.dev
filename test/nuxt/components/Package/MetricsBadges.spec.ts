import type { VueWrapper } from '@vue/test-utils'
import type { PackageAnalysisResponse } from '~/composables/usePackageAnalysis'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { nextTick, ref } from 'vue'
import PackageMetricsBadges from '~/components/Package/MetricsBadges.vue'

const { mockUsePackageAnalysis } = vi.hoisted(() => ({
  mockUsePackageAnalysis: vi.fn(),
}))

mockNuxtImport('usePackageAnalysis', () => mockUsePackageAnalysis)

describe('PackageMetricsBadges', () => {
  let wrapper: VueWrapper

  afterEach(() => wrapper?.unmount())

  it('renders the badges', async () => {
    mockUsePackageAnalysis.mockReturnValue({
      data: ref({ moduleFormat: 'dual', types: { kind: 'included' } }),
      status: ref('success'),
    })

    wrapper = await mountSuspended(PackageMetricsBadges, {
      props: { packageName: 'ufo' },
    })

    const text = wrapper.text()
    expect(text).toContain('Types')
    expect(text).toContain('ESM')
    expect(text).toContain('CJS')
    expect(text).not.toContain('WASM')
  })

  it('links to the separate types package', async () => {
    mockUsePackageAnalysis.mockReturnValue({
      data: ref({ package: 'foo', types: { kind: '@types', packageName: '@types/foo' } }),
      status: ref('success'),
    })

    wrapper = await mountSuspended(PackageMetricsBadges, { props: { packageName: 'foo' } })

    expect(wrapper.get('a[href="/package/@types/foo"]').text()).toBe('Types')
  })

  it.each([
    ['@types/foo', 'foo'],
    ['@types/scope__pkg', '@scope/pkg'],
  ])('links %s to the unversioned original package', async (name, original) => {
    mockUsePackageAnalysis.mockReturnValue({
      data: ref({ package: name, types: { kind: 'included' }, originalPackageName: original }),
      status: ref('success'),
    })

    wrapper = await mountSuspended(PackageMetricsBadges, {
      props: { packageName: name, version: '1.2.3' },
    })

    expect(wrapper.get(`a[href="/package/${original}"]`).text()).toBe(`View ${original}`)
    expect(wrapper.text()).toContain('Types')
  })

  it.each([{ package: '@types/node' }, { package: '@types/foo', originalPackageName: 'foo' }])(
    'does not show an unconfirmed or stale link for @types/node with $package data',
    async data => {
      mockUsePackageAnalysis.mockReturnValue({
        data: ref({ ...data, types: { kind: 'included' } }),
        status: ref('success'),
      })

      wrapper = await mountSuspended(PackageMetricsBadges, {
        props: { packageName: '@types/node' },
      })

      expect(wrapper.find('a').exists()).toBe(false)
    },
  )

  it('shows the original link only once the current analysis has verified it', async () => {
    const data = ref<Partial<PackageAnalysisResponse>>()
    const status = ref('pending')
    mockUsePackageAnalysis.mockReturnValue({ data, status })
    wrapper = await mountSuspended(PackageMetricsBadges, {
      props: { packageName: '@types/scope__pkg' },
    })
    expect(wrapper.find('a').exists()).toBe(false)

    status.value = 'success'
    data.value = { package: '@types/scope__pkg', types: { kind: 'included' }, moduleFormat: 'dual' }
    await nextTick()
    expect(wrapper.find('a').exists()).toBe(false)
    expect(wrapper.text()).toContain('Types')
    expect(wrapper.text()).toContain('CJS')

    data.value = { ...data.value, originalPackageName: '@scope/pkg' }
    await nextTick()
    expect(wrapper.get('a[href="/package/@scope/pkg"]').text()).toBe('View @scope/pkg')
  })

  it('renders the wasm label', async () => {
    mockUsePackageAnalysis.mockReturnValue({
      data: ref({ moduleFormat: 'wasm' }),
      status: ref('success'),
    })

    wrapper = await mountSuspended(PackageMetricsBadges, {
      props: { packageName: 'swc-plugin-transform-webpack-context' },
    })

    const text = wrapper.text()
    expect(text).toContain('WASM')
    expect(text).not.toContain('ESM')
  })

  it('does not render the CJS label when no CJS', async () => {
    mockUsePackageAnalysis.mockReturnValue({
      data: ref({ moduleFormat: 'esm', types: { kind: 'included' } }),
      status: ref('success'),
    })

    wrapper = await mountSuspended(PackageMetricsBadges, {
      props: { packageName: '@nuxt/kit' },
    })

    const text = wrapper.text()
    expect(text).toContain('Types')
    expect(text).toContain('ESM')
    expect(text).not.toContain('CJS')
    expect(text).not.toContain('WASM')
  })
})
