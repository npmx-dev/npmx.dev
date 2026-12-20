import { describe, expect, it, vi } from 'vite-plus/test'
import { defineComponent, h, nextTick } from 'vue'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import FacetScatterChart from '~/components/Compare/FacetScatterChart.vue'

// vue-data-ui relies on DOM measurements and throws while re-rendering in
// Vitest / Playwright; these tests only exercise the axis selects around it.
vi.mock('vue-data-ui/vue-ui-scatter', () => ({
  VueUiScatter: defineComponent({
    name: 'VueUiScatter',
    props: {
      dataset: { type: Array, default: () => [] },
      config: { type: Object, default: () => ({}) },
    },
    setup() {
      return () => h('div')
    },
  }),
}))

function packageData(name: string, version: string): PackageComparisonData {
  return {
    package: { name, version },
    downloads: 1000,
    packageSize: 2000,
    directDeps: 3,
  }
}

const twoPackages = {
  packages: ['react', 'vue'],
  packagesData: [packageData('react', '19.0.0'), packageData('vue', '3.5.0')],
}

const versionComparison = {
  packages: ['react', 'react@18'],
  packagesData: [packageData('react', '19.0.0'), packageData('react', '18.3.1')],
}

function selectedValue(
  wrapper: { find: (selector: string) => { element: Element } },
  axis: 'x' | 'y',
) {
  return (wrapper.find(`#select-facet-scatter-${axis}`).element as HTMLSelectElement).value
}

describe('FacetScatterChart', () => {
  it('resets the X axis when the list becomes a version comparison', async () => {
    const wrapper = await mountSuspended(FacetScatterChart, { props: twoPackages })
    expect(selectedValue(wrapper, 'x')).toBe('downloads')
    expect(selectedValue(wrapper, 'y')).toBe('installSize')

    await wrapper.setProps(versionComparison)
    await nextTick()

    expect(selectedValue(wrapper, 'x')).toBe('dependencies')
    expect(selectedValue(wrapper, 'y')).toBe('installSize')
  })

  it('resets the Y axis when its facet is hidden in a version comparison', async () => {
    const wrapper = await mountSuspended(FacetScatterChart, { props: twoPackages })
    await wrapper.find('#select-facet-scatter-x').setValue('packageSize')
    await wrapper.find('#select-facet-scatter-y').setValue('downloads')
    expect(selectedValue(wrapper, 'y')).toBe('downloads')

    await wrapper.setProps(versionComparison)
    await nextTick()

    expect(selectedValue(wrapper, 'x')).toBe('packageSize')
    expect(selectedValue(wrapper, 'y')).toBe('installSize')
  })

  it('keeps a user-picked facet that is still chartable', async () => {
    const wrapper = await mountSuspended(FacetScatterChart, { props: twoPackages })
    await wrapper.find('#select-facet-scatter-x').setValue('packageSize')
    await wrapper.find('#select-facet-scatter-y').setValue('dependencies')

    await wrapper.setProps(versionComparison)
    await nextTick()

    expect(selectedValue(wrapper, 'x')).toBe('packageSize')
    expect(selectedValue(wrapper, 'y')).toBe('dependencies')
  })
})
