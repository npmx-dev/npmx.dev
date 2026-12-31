import type { PackageComparisonData } from '~/composables/usePackageComparison'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import CopyToClipboardButtonComponent from '~/components/CopyToClipboardButton.vue'

const mockPackagesData = ref<(PackageComparisonData | null)[]>([])
const mockStatus = ref<'idle' | 'pending' | 'success' | 'error'>('idle')
const mockGetFacetValues = ref<(facet: ComparisonFacet) => (FacetValue | null)[]>(() => [])

mockNuxtImport('usePackageComparison', () => {
  return () => ({
    packagesData: mockPackagesData,
    status: mockStatus,
    getFacetValues: (facet: ComparisonFacet) => mockGetFacetValues.value(facet),
    isFacetLoading: () => false,
    isColumnLoading: () => false,
  })
})

mockNuxtImport('useCompareReplacements', () => {
  return () => ({
    noDepSuggestions: computed(() => []),
    infoSuggestions: computed(() => []),
    replacements: computed(() => new Map()),
  })
})

function makePackageData(name: string): PackageComparisonData {
  return {
    package: { name, version: '1.0.0' } as ComparisonPackage,
    directDeps: 0,
  }
}

async function mountComparePage(route: string) {
  const ComparePage = await import('~/pages/compare.vue')
  return mountSuspended(ComparePage.default, { route })
}

describe('compare page command palette commands', () => {
  afterEach(() => {
    mockPackagesData.value = []
    mockStatus.value = 'idle'
    const commandPalette = useCommandPalette()
    commandPalette.close()
    commandPalette.contextCommands.value = []
  })

  it('does not register copy-markdown command with only 1 package', async () => {
    mockPackagesData.value = [makePackageData('react')]
    mockStatus.value = 'success'

    const wrapper = await mountComparePage('/compare?packages=react')
    const { contextCommands } = useCommandPalette()

    const allCommands = contextCommands.value.flatMap(entry => entry.commands)
    expect(allCommands.find(c => c.id === 'compare-copy-markdown')).toBeUndefined()
    expect(allCommands.find(c => c.id === 'compare-select-all')).toBeTruthy()

    wrapper.unmount()
  })

  it('does not register copy-markdown command while data is loading', async () => {
    mockPackagesData.value = [null, null]
    mockStatus.value = 'pending'

    const wrapper = await mountComparePage('/compare?packages=react,vue')
    const { contextCommands } = useCommandPalette()

    const allCommands = contextCommands.value.flatMap(entry => entry.commands)
    expect(allCommands.find(c => c.id === 'compare-copy-markdown')).toBeUndefined()

    wrapper.unmount()
  })

  it('registers copy-markdown command with 2+ packages and loaded data', async () => {
    mockPackagesData.value = [makePackageData('react'), makePackageData('vue')]
    mockStatus.value = 'success'

    const wrapper = await mountComparePage('/compare?packages=react,vue')
    const { contextCommands } = useCommandPalette()

    const allCommands = contextCommands.value.flatMap(entry => entry.commands)
    expect(allCommands.find(c => c.id === 'compare-copy-markdown')).toBeTruthy()

    wrapper.unmount()
  })
})

describe('compare page copy-as-markdown button', () => {
  afterEach(() => {
    mockPackagesData.value = []
    mockStatus.value = 'idle'
    const commandPalette = useCommandPalette()
    commandPalette.close()
    commandPalette.contextCommands.value = []
  })

  it('shows copy-as-markdown button when all packages have loaded data', async () => {
    mockPackagesData.value = [makePackageData('react'), makePackageData('vue')]
    mockStatus.value = 'success'

    const wrapper = await mountComparePage('/compare?packages=react,vue')

    expect(wrapper.findComponent(CopyToClipboardButtonComponent).exists()).toBe(true)

    wrapper.unmount()
  })

  it('does not show copy-as-markdown button when only some packages have loaded data', async () => {
    // Simulate a partial-load race: 2 packages in the URL but only the first has data yet.
    mockPackagesData.value = [makePackageData('react'), null]
    mockStatus.value = 'pending'

    const wrapper = await mountComparePage('/compare?packages=react,vue')

    // The button must not appear until every requested package has loaded its data.
    expect(wrapper.findComponent(CopyToClipboardButtonComponent).exists()).toBe(false)

    wrapper.unmount()
  })

  it('does not register copy-markdown command when only some packages have loaded data', async () => {
    // Same race: 2 packages in the URL but only the first has data yet.
    mockPackagesData.value = [makePackageData('react'), null]
    mockStatus.value = 'pending'

    const wrapper = await mountComparePage('/compare?packages=react,vue')
    const { contextCommands } = useCommandPalette()

    const allCommands = contextCommands.value.flatMap(entry => entry.commands)
    // The command-palette entry must not appear until every requested package has loaded.
    expect(allCommands.find(c => c.id === 'compare-copy-markdown')).toBeUndefined()

    wrapper.unmount()
  })
})

/**
 * Captures what the page copies. Rejecting the async clipboard API forces
 * useClipboard onto its textarea + execCommand fallback whether or not the
 * headless browser grants clipboard-write, so one capture path covers both.
 */
function captureClipboard() {
  const copied: string[] = []
  vi.spyOn(navigator.clipboard, 'write').mockRejectedValue(new Error('denied'))
  vi.spyOn(document, 'execCommand').mockImplementation(() => {
    copied.push((document.activeElement as HTMLTextAreaElement).value)
    return true
  })
  return copied
}

describe('compare page markdown export', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    mockPackagesData.value = []
    mockStatus.value = 'idle'
    mockGetFacetValues.value = () => []
    const commandPalette = useCommandPalette()
    commandPalette.close()
    commandPalette.contextCommands.value = []
  })

  it('carries the reason for a withheld vulnerabilities cell into the copied table', async () => {
    const reason = 'Warning: no security data source is enabled'
    mockPackagesData.value = [makePackageData('react'), makePackageData('vue')]
    mockStatus.value = 'success'
    mockGetFacetValues.value = facet =>
      facet === 'vulnerabilities'
        ? [
            { raw: null, display: '—', status: 'muted', tooltip: reason },
            { raw: null, display: '—', status: 'muted', tooltip: reason },
          ]
        : []
    const copied = captureClipboard()

    const wrapper = await mountComparePage(
      '/compare?packages=react,vue&facets=vulnerabilities,engines',
    )
    wrapper.findComponent(CopyToClipboardButtonComponent).vm.$emit('click')
    await vi.waitFor(() => expect(copied).toHaveLength(1))

    const vulnRow = copied[0]!.split('\n').find(row => row.includes('—'))
    expect(vulnRow).toContain(`— (${reason})`)

    wrapper.unmount()
  })

  it('leaves cells that have a raw value but a tooltip unchanged', async () => {
    mockPackagesData.value = [makePackageData('react'), makePackageData('vue')]
    mockStatus.value = 'success'
    mockGetFacetValues.value = facet =>
      facet === 'types'
        ? [
            { raw: 'binary', display: 'N/A', status: 'muted', tooltip: 'binary only' },
            { raw: 'included', display: 'Included', status: 'good' },
          ]
        : []
    const copied = captureClipboard()

    const wrapper = await mountComparePage('/compare?packages=react,vue&facets=types')
    wrapper.findComponent(CopyToClipboardButtonComponent).vm.$emit('click')
    await vi.waitFor(() => expect(copied).toHaveLength(1))

    const markdown = copied[0]!
    expect(markdown).toContain('N/A')
    expect(markdown).not.toContain('binary only')

    wrapper.unmount()
  })
})
