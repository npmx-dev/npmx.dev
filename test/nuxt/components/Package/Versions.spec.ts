import type { DOMWrapper } from '@vue/test-utils'
import type { ReleaseLinesSummary } from '#shared/utils/release-lines'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it, vi, beforeEach } from 'vite-plus/test'
import PackageVersions from '~/components/Package/Versions.vue'
import { packageVersionsRoute } from '~/utils/router'

// Mock the fetchAllPackageVersions function
const mockFetchAllPackageVersions = vi.fn()
vi.mock('~/utils/npm/api', () => ({
  fetchAllPackageVersions: (...args: unknown[]) => mockFetchAllPackageVersions(...args),
}))

/**
 * Helper to create a minimal SlimVersion for testing
 */
function createVersion(
  version: string,
  options: {
    deprecated?: string
    hasProvenance?: boolean
    hasStagedPublish?: boolean
  } = {},
): SlimVersion {
  return {
    version,
    deprecated: options.deprecated,
    tags: undefined,
    ...(options.hasProvenance || options.hasStagedPublish
      ? {
          trustStatus: {
            provenance: !!options.hasProvenance,
            trustedPublisher: false,
            stagedPublish: !!options.hasStagedPublish,
          },
        }
      : {}),
  } as SlimVersion
}

/**
 * Predicate for filtering anchor elements to version links only,
 * excluding anchor links, external links, and action buttons.
 */
function isVersionLink(a: DOMWrapper<Element>): boolean {
  return (
    !a.attributes('href')?.startsWith('#') &&
    a.attributes('target') !== '_blank' &&
    !a.attributes('data-testid')?.includes('view-distribution-link') &&
    !a.attributes('data-testid')?.includes('view-all-versions-link')
  )
}

function versionInfo(version: string, time: string): PackageVersionInfo {
  return {
    version,
    time,
    trustStatus: { provenance: false, trustedPublisher: false, stagedPublish: false },
  }
}

/**
 * Helper to create the server-computed release lines for a package
 */
function summary(
  lines: [key: string, head: string][],
  olderKeys: string[] = [],
  prereleaseChannelCount = 0,
): ReleaseLinesSummary {
  return {
    computedAt: Date.now(),
    lines: lines.map(([key, head]) => ({ head, isDeprecated: false, key, versionCount: 2 })),
    olderKeys,
    prereleaseChannelCount,
    splitsZeroMinors: lines[0]?.[0].startsWith('0.') ?? false,
    taggedChannelVersionCounts: {},
  }
}

function getRouter(
  component: Awaited<ReturnType<typeof mountSuspended>>,
): Pick<typeof component.vm.$router, 'resolve'> {
  return component.vm.$router
}

describe('PackageVersions', () => {
  beforeEach(() => {
    mockFetchAllPackageVersions.mockReset()
  })

  describe('basic rendering', () => {
    it('renders the Versions section', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '1.0.0': createVersion('1.0.0'),
          },
          distTags: { latest: '1.0.0' },
          time: { '1.0.0': '2024-01-15T12:00:00.000Z' },
        },
      })

      expect(component.find('#versions').exists()).toBe(true)
    })

    it('does not render when there are no dist-tags', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {},
          distTags: {},
          time: {},
        },
      })

      expect(component.find('section').exists()).toBe(false)
    })

    it('renders version links with correct routes', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '2.0.0': createVersion('2.0.0'),
          },
          distTags: { latest: '2.0.0' },
          time: { '2.0.0': '2024-01-15T12:00:00.000Z' },
        },
      })

      // Find version links (exclude anchor links, external links, and action buttons)
      const versionLinks = component.findAll('a').filter(isVersionLink)
      expect(versionLinks.length).toBeGreaterThan(0)
      expect(versionLinks[0]?.text()).toBe('2.0.0')
    })

    it('renders scoped package version links correctly', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: '@scope/test-package',
          versions: {
            '1.0.0': createVersion('1.0.0'),
          },
          distTags: { latest: '1.0.0' },
          time: { '1.0.0': '2024-01-15T12:00:00.000Z' },
        },
      })

      // Find version links (exclude anchor links, external links, and action buttons)
      const versionLinks = component.findAll('a').filter(isVersionLink)
      expect(versionLinks.length).toBeGreaterThan(0)
      expect(versionLinks[0]?.text()).toBe('1.0.0')
    })

    it('renders preview releases link when URL is provided', async () => {
      const previewReleasesUrl = 'https://pkg.pr.new/~/vitejs/vite'

      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'vite',
          versions: {
            '1.0.0': createVersion('1.0.0'),
          },
          distTags: { latest: '1.0.0' },
          time: { '1.0.0': '2024-01-15T12:00:00.000Z' },
          previewReleasesUrl,
        },
      })

      const link = component.find('[data-testid="preview-releases-link"]')
      expect(link.exists()).toBe(true)
      expect(link.attributes('href')).toBe(previewReleasesUrl)
      expect(link.text()).toContain('Preview releases')
    })

    it('does not render preview releases link when URL is missing', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'vite',
          versions: {
            '1.0.0': createVersion('1.0.0'),
          },
          distTags: { latest: '1.0.0' },
          time: { '1.0.0': '2024-01-15T12:00:00.000Z' },
        },
      })

      expect(component.find('[data-testid="preview-releases-link"]').exists()).toBe(false)
    })

    it('view-all-versions link uses packageVersionsRoute for unscoped packages', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '1.0.0': createVersion('1.0.0'),
          },
          distTags: { latest: '1.0.0' },
          time: { '1.0.0': '2024-01-15T12:00:00.000Z' },
        },
      })

      const router = getRouter(component)
      const expectedHref = router.resolve(packageVersionsRoute('test-package')).href
      const viewAll = component.find('[data-testid="view-all-versions-link"]')
      expect(viewAll.attributes('href')).toBe(expectedHref)
    })

    it('view-all-versions link uses packageVersionsRoute for scoped packages', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: '@scope/test-package',
          versions: {
            '1.0.0': createVersion('1.0.0'),
          },
          distTags: { latest: '1.0.0' },
          time: { '1.0.0': '2024-01-15T12:00:00.000Z' },
        },
      })

      const router = getRouter(component)
      const expectedHref = router.resolve(packageVersionsRoute('@scope/test-package')).href
      const viewAll = component.find('[data-testid="view-all-versions-link"]')
      expect(viewAll.attributes('href')).toBe(expectedHref)
    })

    it('highlights the current version row when selectedVersion prop matches', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '2.0.0': createVersion('2.0.0'),
            '1.0.0': createVersion('1.0.0'),
          },
          distTags: { latest: '2.0.0', stable: '1.0.0' },
          time: {
            '2.0.0': '2024-01-15T12:00:00.000Z',
            '1.0.0': '2024-01-01T12:00:00.000Z',
          },
          selectedVersion: '1.0.0',
        },
      })

      // Find the release line rows
      const versionRows = component.findAll('[class*="group/version-row"]')
      const highlightedRows = versionRows.filter(row => row.classes().includes('bg-bg-subtle'))
      expect(highlightedRows.length).toBe(1)
      expect(highlightedRows[0]!.text()).toContain('1.0.0')
    })

    it('uses accent color for latest tag', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '2.0.0': createVersion('2.0.0'),
            '1.0.0': createVersion('1.0.0'),
          },
          distTags: { latest: '2.0.0', stable: '1.0.0' },
          time: {
            '2.0.0': '2024-01-15T12:00:00.000Z',
            '1.0.0': '2024-01-01T12:00:00.000Z',
          },
          selectedVersion: '1.0.0',
        },
      })

      const latestTag = component.findAll('span').find(span => span.text() === 'latest')
      expect(latestTag?.classes()).toContain('text-accent')
    })
  })

  describe('dist-tag display', () => {
    it('displays dist-tag labels below version', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '1.0.0': createVersion('1.0.0'),
          },
          distTags: { latest: '1.0.0' },
          time: { '1.0.0': '2024-01-15T12:00:00.000Z' },
        },
      })

      expect(component.text()).toContain('latest')
    })

    it('displays multiple tags for same version', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '1.0.0': createVersion('1.0.0'),
          },
          distTags: {
            latest: '1.0.0',
            stable: '1.0.0',
          },
          time: { '1.0.0': '2024-01-15T12:00:00.000Z' },
        },
      })

      const text = component.text()
      expect(text).toContain('latest')
      expect(text).toContain('stable')
    })

    it('shows "latest" tag first when multiple tags exist', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '1.0.0': createVersion('1.0.0'),
          },
          distTags: {
            alpha: '1.0.0',
            latest: '1.0.0',
            beta: '1.0.0',
          },
          time: { '1.0.0': '2024-01-15T12:00:00.000Z' },
        },
      })

      // Find all tag spans
      const tagSpans = component.findAll('span').filter(span => {
        const text = span.text()
        return text === 'latest' || text === 'alpha' || text === 'beta'
      })

      expect(tagSpans.length).toBeGreaterThanOrEqual(3)
      // latest should be first
      expect(tagSpans[0]?.text()).toBe('latest')
    })

    it('sorts release lines by version descending', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '1.0.0': createVersion('1.0.0'),
            '2.0.0': createVersion('2.0.0'),
            '1.5.0': createVersion('1.5.0'),
          },
          distTags: {
            old: '1.0.0',
            latest: '2.0.0',
            stable: '1.5.0',
          },
          time: {
            '1.0.0': '2024-01-01T00:00:00.000Z',
            '1.5.0': '2024-01-10T00:00:00.000Z',
            '2.0.0': '2024-01-15T00:00:00.000Z',
          },
        },
      })

      // Find version links (exclude anchor links that start with # and external links)
      const versionLinks = component.findAll('a').filter(isVersionLink)
      const versions = versionLinks.map(l => l.text())
      // Should be sorted by version descending
      expect(versions[0]).toBe('2.0.0')
    })
  })

  describe('deprecated versions', () => {
    it('applies deprecated styling to deprecated versions', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '1.0.0': createVersion('1.0.0', { deprecated: 'Use 2.0.0 instead' }),
          },
          distTags: { latest: '1.0.0' },
          time: { '1.0.0': '2024-01-15T12:00:00.000Z' },
        },
      })

      // Find version links (exclude anchor links that start with # and external links)
      const versionLinks = component.findAll('a').filter(isVersionLink)
      expect(versionLinks.length).toBeGreaterThan(0)
      expect(versionLinks[0]?.classes()).toContain('text-red-800')
    })

    it('shows deprecated version in title attribute', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '1.0.0': createVersion('1.0.0', { deprecated: 'Use 2.0.0 instead' }),
          },
          distTags: { latest: '1.0.0' },
          time: { '1.0.0': '2024-01-15T12:00:00.000Z' },
        },
      })

      // Find version links (exclude anchor links that start with # and external links)
      const versionLinks = component.findAll('a').filter(isVersionLink)
      expect(versionLinks.length).toBeGreaterThan(0)
      expect(versionLinks[0]?.attributes('title')).toContain('deprecated')
    })

    it('collapses deprecated release lines when the package is not deprecated', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '3.0.0': createVersion('3.0.0'),
            '2.0.0': createVersion('2.0.0', { deprecated: 'Old version' }),
            '1.0.0': createVersion('1.0.0', { deprecated: 'Old version' }),
          },
          distTags: { latest: '3.0.0', old: '2.0.0' },
          time: {
            '1.0.0': '2024-01-01T00:00:00.000Z',
            '2.0.0': '2024-01-10T00:00:00.000Z',
            '3.0.0': '2024-01-15T00:00:00.000Z',
          },
        },
      })

      const versions = component
        .findAll('a')
        .filter(isVersionLink)
        .map(link => link.text())
      expect(versions).toEqual(['3.0.0'])
      expect(component.find('[data-testid="older-section-button"]').text()).toContain('2.x – 1.x')
    })
  })

  describe('provenance badge', () => {
    it('shows provenance badge for versions with attestations', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '1.0.0': createVersion('1.0.0', { hasProvenance: true }),
          },
          distTags: { latest: '1.0.0' },
          time: { '1.0.0': '2024-01-15T12:00:00.000Z' },
        },
      })

      // ProvenanceBadge component should be rendered
      const provenanceBadge = component.findComponent({ name: 'ProvenanceBadge' })
      expect(provenanceBadge.exists()).toBe(true)
    })

    it('does not show provenance badge for versions without attestations', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '1.0.0': createVersion('1.0.0', { hasProvenance: false }),
          },
          distTags: { latest: '1.0.0' },
          time: { '1.0.0': '2024-01-15T12:00:00.000Z' },
        },
      })

      const provenanceBadge = component.findComponent({ name: 'ProvenanceBadge' })
      expect(provenanceBadge.exists()).toBe(false)
    })

    it('shows staged publishing when a version was approved from staging', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '1.0.0': createVersion('1.0.0', {
              hasProvenance: true,
              hasStagedPublish: true,
            }),
          },
          distTags: { latest: '1.0.0' },
          time: { '1.0.0': '2026-08-03T12:00:00.000Z' },
        },
      })

      const badge = component.findComponent({ name: 'StagedPublishBadge' })
      expect(badge.exists()).toBe(true)
      expect(badge.get('a').attributes()).toMatchObject({
        href: 'https://docs.npmjs.com/staged-publishing/',
        target: '_blank',
        rel: 'noopener noreferrer',
        title: 'Published through staged publishing with 2FA approval',
      })
      expect(component.findComponent({ name: 'ProvenanceBadge' }).exists()).toBe(true)
    })
  })

  describe('datetime display', () => {
    it('shows DateTime component for versions with time', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '1.0.0': createVersion('1.0.0'),
          },
          distTags: { latest: '1.0.0' },
          time: { '1.0.0': '2024-01-15T12:00:00.000Z' },
        },
      })

      const dateTime = component.findComponent({ name: 'DateTime' })
      expect(dateTime.exists()).toBe(true)
    })
  })

  describe('expand/collapse rows', () => {
    it('shows expand button for release lines', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '1.0.0': createVersion('1.0.0'),
          },
          distTags: { latest: '1.0.0' },
          time: { '1.0.0': '2024-01-15T12:00:00.000Z' },
        },
      })

      const expandButton = component.find('[data-testid="tag-expand-button"]')
      expect(expandButton.exists()).toBe(true)
      expect(expandButton.attributes('aria-expanded')).toBe('false')
    })

    it('has correct aria-label on expand button', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '1.0.0': createVersion('1.0.0'),
          },
          distTags: { latest: '1.0.0' },
          time: { '1.0.0': '2024-01-15T12:00:00.000Z' },
        },
      })

      const expandButton = component.find('[data-testid="tag-expand-button"]')
      expect(expandButton.attributes('aria-label')).toBe('Expand 1.x')
    })

    it('loads versions and toggles expanded state on click', async () => {
      mockFetchAllPackageVersions.mockResolvedValue([
        {
          version: '1.0.0',
          time: '2024-01-15T12:00:00.000Z',
          trustStatus: { provenance: false, trustedPublisher: false, stagedPublish: false },
        },
        {
          version: '0.9.0',
          time: '2024-01-10T12:00:00.000Z',
          trustStatus: { provenance: false, trustedPublisher: false, stagedPublish: false },
        },
      ])

      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '1.0.0': createVersion('1.0.0'),
          },
          distTags: { latest: '1.0.0' },
          time: { '1.0.0': '2024-01-15T12:00:00.000Z' },
        },
      })

      const expandButton = component.find('[data-testid="tag-expand-button"]')
      await expandButton.trigger('click')

      // Wait for async operation
      await vi.waitFor(() => {
        expect(mockFetchAllPackageVersions).toHaveBeenCalledWith('test-package')
      })
    })

    it('does not show expand buttons for groups with a single version', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '3.0.0-beta.1': createVersion('3.0.0-beta.1'),
            '2.0.0': createVersion('2.0.0'),
            '1.1.2': createVersion('1.1.2'),
          },
          distTags: { latest: '2.0.0', next: '3.0.0-beta.1' },
          time: {
            '3.0.0-beta.1': '2024-03-01T00:00:00.000Z',
            '2.0.0': '2024-02-01T00:00:00.000Z',
            '1.1.2': '2024-01-01T00:00:00.000Z',
          },
          releaseLines: {
            computedAt: Date.now(),
            lines: [
              { head: '2.0.0', isDeprecated: false, key: '2', versionCount: 1 },
              { head: '1.1.2', isDeprecated: false, key: '1', versionCount: 2 },
            ],
            olderKeys: [],
            prereleaseChannelCount: 1,
            splitsZeroMinors: false,
            taggedChannelVersionCounts: { '3:beta': 1 },
          },
        },
      })

      const labels = component
        .findAll('[data-testid="tag-expand-button"]')
        .map(button => button.attributes('aria-label'))
      expect(labels).toEqual(['Expand 1.x'])
    })

    it('collapses when clicking expanded row', async () => {
      // Return multiple versions so the expand button stays visible after loading
      mockFetchAllPackageVersions.mockResolvedValue([
        {
          version: '1.2.0',
          time: '2024-01-15T12:00:00.000Z',
          trustStatus: { provenance: false, trustedPublisher: false, stagedPublish: false },
        },
        {
          version: '1.1.0',
          time: '2024-01-12T12:00:00.000Z',
          trustStatus: { provenance: false, trustedPublisher: false, stagedPublish: false },
        },
        {
          version: '1.0.0',
          time: '2024-01-10T12:00:00.000Z',
          trustStatus: { provenance: false, trustedPublisher: false, stagedPublish: false },
        },
      ])

      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '1.2.0': createVersion('1.2.0'),
          },
          distTags: { latest: '1.2.0' },
          time: { '1.2.0': '2024-01-15T12:00:00.000Z' },
        },
      })

      // Get initial expand button
      const expandButton = component.find('[data-testid="tag-expand-button"]')
      expect(expandButton.exists()).toBe(true)

      // Expand
      await expandButton.trigger('click')

      // Wait for versions to load and expansion to happen
      await vi.waitFor(() => {
        expect(mockFetchAllPackageVersions).toHaveBeenCalled()
      })

      // Wait for the component to update after loading
      await vi.waitFor(
        () => {
          const btn = component.find('[data-testid="tag-expand-button"][aria-expanded="true"]')
          expect(btn.exists()).toBe(true)
        },
        { timeout: 2000 },
      )

      // Now collapse by clicking again
      const expandedButton = component.find(
        '[data-testid="tag-expand-button"][aria-expanded="true"]',
      )
      await expandedButton.trigger('click')

      await vi.waitFor(
        () => {
          const btn = component.find('[data-testid="tag-expand-button"][aria-expanded="false"]')
          expect(btn.exists()).toBe(true)
        },
        { timeout: 2000 },
      )
    })
  })

  describe('release lines', () => {
    it('keeps versions from the packument that the loaded list does not have yet', async () => {
      mockFetchAllPackageVersions.mockResolvedValue([
        versionInfo('1.0.0', '2024-01-01T00:00:00.000Z'),
      ])
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: { '2.0.0': createVersion('2.0.0'), '1.0.0': createVersion('1.0.0') },
          distTags: { latest: '2.0.0' },
          time: {
            '2.0.0': '2024-02-01T00:00:00.000Z',
            '1.0.0': '2024-01-01T00:00:00.000Z',
          },
          releaseLines: summary([
            ['2', '2.0.0'],
            ['1', '1.0.0'],
          ]),
        },
      })

      await component.find('[data-testid="tag-expand-button"]').trigger('click')

      await vi.waitFor(() => {
        expect(mockFetchAllPackageVersions).toHaveBeenCalled()
        const versions = component
          .findAll('a')
          .filter(isVersionLink)
          .map(l => l.text())
        expect(versions).toContain('2.0.0')
        expect(versions).toContain('1.0.0')
      })
    })

    it('does not restore a withdrawn deprecation from the loaded list', async () => {
      mockFetchAllPackageVersions.mockResolvedValue([
        { ...versionInfo('1.0.1', '2024-02-01T00:00:00.000Z'), deprecated: 'Broken build' },
        versionInfo('1.0.0', '2024-01-01T00:00:00.000Z'),
      ])
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: { '1.0.1': createVersion('1.0.1') },
          distTags: { latest: '1.0.1' },
          time: { '1.0.1': '2024-02-01T00:00:00.000Z' },
          releaseLines: summary([['1', '1.0.1']]),
        },
      })

      await component.find('[data-testid="tag-expand-button"]').trigger('click')

      await vi.waitFor(() => {
        const links = component.findAll('a').filter(isVersionLink)
        expect(links.map(link => link.text())).toEqual(['1.0.1', '1.0.0'])
        expect(links[0]?.attributes('title')).toBe('1.0.1')
      })
    })

    it('shows one row per major with its newest version', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '2.1.0': createVersion('2.1.0'),
            '2.0.0': createVersion('2.0.0'),
            '1.4.0': createVersion('1.4.0'),
          },
          distTags: { latest: '2.1.0' },
          time: {
            '2.1.0': '2024-03-01T00:00:00.000Z',
            '2.0.0': '2024-02-01T00:00:00.000Z',
            '1.4.0': '2024-01-01T00:00:00.000Z',
          },
          releaseLines: summary([
            ['2', '2.1.0'],
            ['1', '1.4.0'],
          ]),
        },
      })

      const versions = component
        .findAll('a')
        .filter(isVersionLink)
        .map(link => link.text())
      expect(versions).toEqual(['2.1.0', '1.4.0'])
      expect(
        component.findAll('[data-testid="tag-expand-button"]')[1]?.attributes('aria-label'),
      ).toBe('Expand 1.x')
    })

    it('groups 0.x packages by minor', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '0.10.1': createVersion('0.10.1'),
            '0.9.3': createVersion('0.9.3'),
          },
          distTags: { latest: '0.10.1' },
          time: {
            '0.10.1': '2024-02-01T00:00:00.000Z',
            '0.9.3': '2024-01-01T00:00:00.000Z',
          },
        },
      })

      const labels = component
        .findAll('[data-testid="tag-expand-button"]')
        .map(button => button.attributes('aria-label'))
      expect(labels).toEqual(['Expand 0.10.x', 'Expand 0.9.x'])
    })

    it('shows the versions of a line when it is expanded, without prereleases', async () => {
      mockFetchAllPackageVersions.mockResolvedValue([
        versionInfo('2.1.0', '2024-03-01T00:00:00.000Z'),
        versionInfo('2.0.0', '2024-02-01T00:00:00.000Z'),
        versionInfo('2.0.0-beta.1', '2024-01-15T00:00:00.000Z'),
        versionInfo('1.4.0', '2024-01-01T00:00:00.000Z'),
      ])

      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: { '2.1.0': createVersion('2.1.0'), '1.4.0': createVersion('1.4.0') },
          distTags: { latest: '2.1.0' },
          time: { '2.1.0': '2024-03-01T00:00:00.000Z', '1.4.0': '2024-01-01T00:00:00.000Z' },
        },
      })

      await component.find('[data-testid="tag-expand-button"]').trigger('click')

      await vi.waitFor(() => {
        const versions = component
          .findAll('a')
          .filter(isVersionLink)
          .map(link => link.text())
        expect(versions).toEqual(['2.1.0', '2.0.0', '1.4.0'])
      })
    })

    it('highlights the line of the selected version', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: { '2.1.0': createVersion('2.1.0'), '1.4.0': createVersion('1.4.0') },
          distTags: { latest: '2.1.0' },
          time: { '2.1.0': '2024-03-01T00:00:00.000Z', '1.4.0': '2024-01-01T00:00:00.000Z' },
          selectedVersion: '1.2.0',
        },
      })

      const highlighted = component
        .findAll('[class*="group/version-row"]')
        .filter(row => row.classes().includes('bg-bg-subtle'))
      expect(highlighted.map(row => row.text())).toEqual([expect.stringContaining('1.4.0')])
    })
  })

  describe('older versions section', () => {
    const olderProps = {
      packageName: 'test-package',
      versions: {
        '7.0.0': createVersion('7.0.0'),
        '6.0.0': createVersion('6.0.0'),
        '5.0.0': createVersion('5.0.0'),
        '4.0.0': createVersion('4.0.0'),
      },
      distTags: { latest: '7.0.0' },
      time: {
        '7.0.0': '2024-07-01T00:00:00.000Z',
        '6.0.0': '2024-06-01T00:00:00.000Z',
        '5.0.0': '2024-05-01T00:00:00.000Z',
        '4.0.0': '2024-04-01T00:00:00.000Z',
      },
      releaseLines: summary(
        [
          ['7', '7.0.0'],
          ['6', '6.0.0'],
          ['5', '5.0.0'],
          ['4', '4.0.0'],
        ],
        ['3', '2', '1'],
      ),
    }

    it('names the range of collapsed lines', async () => {
      const component = await mountSuspended(PackageVersions, { props: olderProps })

      const button = component.find('[data-testid="older-section-button"]')
      expect(button.text()).toContain('Older versions')
      expect(button.text()).toContain('3.x – 1.x')
      expect(button.attributes('aria-expanded')).toBe('false')
    })

    it('does not render without older lines', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: { ...olderProps, releaseLines: summary([['7', '7.0.0']]) },
      })

      expect(component.find('[data-testid="older-section-button"]').exists()).toBe(false)
    })

    it('loads and lists the older lines on expand', async () => {
      mockFetchAllPackageVersions.mockResolvedValue(
        ['7.0.0', '6.0.0', '5.0.0', '4.0.0', '3.1.0', '3.0.0', '2.0.0', '1.0.0'].map(
          (version, index) =>
            versionInfo(version, `2024-0${8 - Math.min(index, 7)}-01T00:00:00.000Z`),
        ),
      )

      const component = await mountSuspended(PackageVersions, { props: olderProps })
      await component.find('[data-testid="older-section-button"]').trigger('click')

      await vi.waitFor(() => {
        const section = component.find('[data-testid="older-section"]')
        expect(section.exists()).toBe(true)
        const versions = section
          .findAll('a')
          .filter(isVersionLink)
          .map(link => link.text())
        expect(versions).toEqual(['3.1.0', '2.0.0', '1.0.0'])
      })
    })

    it('prefers a version that is not deprecated when loading fails', async () => {
      vi.spyOn(console, 'error').mockImplementationOnce(() => {})
      mockFetchAllPackageVersions.mockRejectedValue(new Error('Network error'))

      const component = await mountSuspended(PackageVersions, {
        props: {
          ...olderProps,
          versions: {
            ...olderProps.versions,
            '1.2.0': createVersion('1.2.0', { deprecated: 'Broken build' }),
            '1.1.0': createVersion('1.1.0'),
          },
        },
      })
      await component.find('[data-testid="older-section-button"]').trigger('click')

      await vi.waitFor(() => {
        const section = component.find('[data-testid="older-section"]')
        expect(section.exists()).toBe(true)
        expect(section.findAll('a').find(isVersionLink)?.text()).toBe('1.1.0')
      })
    })

    it('shows a loading spinner while fetching', async () => {
      const { promise, resolve } = Promise.withResolvers<unknown[]>()
      mockFetchAllPackageVersions.mockReturnValue(promise)

      const component = await mountSuspended(PackageVersions, { props: olderProps })
      await component.find('[data-testid="older-section-button"]').trigger('click')

      await vi.waitFor(() => {
        expect(component.find('[data-testid="loading-spinner"]').exists()).toBe(true)
      })

      resolve([])
    })

    it('highlights the section when the selected version is in an older line', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: { ...olderProps, selectedVersion: '2.3.0' },
      })

      expect(component.find('[data-testid="older-section-button"]').classes()).toContain(
        'bg-bg-subtle',
      )
    })
  })

  describe('prereleases', () => {
    const prereleaseProps = {
      packageName: 'test-package',
      versions: {
        '8.4.4': createVersion('8.4.4'),
        '8.5.0-beta.2': createVersion('8.5.0-beta.2'),
        '6.0.0-alpha.24': createVersion('6.0.0-alpha.24'),
      },
      distTags: { latest: '8.4.4', beta: '8.5.0-beta.2', alpha: '6.0.0-alpha.24' },
      time: {
        '8.4.4': '2026-12-10T00:00:00.000Z',
        '8.5.0-beta.2': '2026-12-12T00:00:00.000Z',
        '6.0.0-alpha.24': '2024-09-01T00:00:00.000Z',
      },
    }

    it('shows tagged prereleases ahead of latest below the release lines', async () => {
      const component = await mountSuspended(PackageVersions, { props: prereleaseProps })

      const versions = component
        .findAll('a')
        .filter(isVersionLink)
        .map(link => link.text())
      expect(versions).toEqual(['8.4.4', '8.5.0-beta.2'])
    })

    it('collapses stale prereleases into the prereleases section', async () => {
      mockFetchAllPackageVersions.mockResolvedValue(
        Object.keys(prereleaseProps.versions).map(version =>
          versionInfo(version, prereleaseProps.time[version as keyof typeof prereleaseProps.time]),
        ),
      )
      const component = await mountSuspended(PackageVersions, { props: prereleaseProps })

      const button = component.find('[data-testid="prereleases-section-button"]')
      expect(button.text()).toContain('Prereleases')
      await button.trigger('click')

      await vi.waitFor(() => {
        const section = component.find('[data-testid="prereleases-section"]')
        expect(section.exists()).toBe(true)
        expect(section.text()).toContain('6.0.0-alpha.24')
      })
    })

    it('keeps prerelease rows below the release lines and older versions', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          ...prereleaseProps,
          releaseLines: summary([['8', '8.4.4']], ['7', '6'], 2),
        },
      })

      const html = component.html()
      expect(html.indexOf('8.4.4')).toBeLessThan(html.indexOf('older-section-button'))
      expect(html.indexOf('older-section-button')).toBeLessThan(html.indexOf('8.5.0-beta.2'))
      expect(html.indexOf('8.5.0-beta.2')).toBeLessThan(html.indexOf('prereleases-section-button'))
    })

    it('shows the prereleases section for untagged prereleases', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: { '2.0.0': createVersion('2.0.0') },
          distTags: { latest: '2.0.0' },
          time: { '2.0.0': '2024-01-01T00:00:00.000Z' },
          releaseLines: summary([['2', '2.0.0']], [], 1),
        },
      })

      expect(component.find('[data-testid="prereleases-section-button"]').exists()).toBe(true)
    })

    it('does not show the prereleases section when every channel has its own row', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '2.0.0': createVersion('2.0.0'),
            '3.0.0-beta.1': createVersion('3.0.0-beta.1'),
          },
          distTags: { latest: '2.0.0', next: '3.0.0-beta.1' },
          time: {
            '2.0.0': '2024-01-01T00:00:00.000Z',
            '3.0.0-beta.1': '2024-02-01T00:00:00.000Z',
          },
          releaseLines: summary([['2', '2.0.0']], [], 1),
        },
      })

      expect(component.text()).toContain('3.0.0-beta.1')
      expect(component.find('[data-testid="prereleases-section-button"]').exists()).toBe(false)
    })

    it('shows the newest tagged build of an upcoming channel that is not deprecated', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '2.0.0': createVersion('2.0.0'),
            '3.0.0-beta.1': createVersion('3.0.0-beta.1'),
            '3.0.0-beta.2': createVersion('3.0.0-beta.2', { deprecated: 'Broken build' }),
          },
          distTags: { latest: '2.0.0', beta: '3.0.0-beta.1', next: '3.0.0-beta.2' },
          time: {
            '2.0.0': '2024-01-01T00:00:00.000Z',
            '3.0.0-beta.1': '2024-02-01T00:00:00.000Z',
            '3.0.0-beta.2': '2024-03-01T00:00:00.000Z',
          },
          releaseLines: summary([['2', '2.0.0']], [], 1),
        },
      })

      const rows = component.findAll('[data-testid="version-group-row"]')
      expect(rows.at(-1)?.text()).toContain('3.0.0-beta.1')
      expect(rows.at(-1)?.text()).not.toContain('3.0.0-beta.2')
    })

    it('keeps the channel of latest visible in packages with only prereleases', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '2.0.0-canary.1': createVersion('2.0.0-canary.1'),
            '2.0.0-beta.1': createVersion('2.0.0-beta.1'),
            '2.0.0-alpha.1': createVersion('2.0.0-alpha.1'),
            '1.0.0-beta.1': createVersion('1.0.0-beta.1'),
          },
          distTags: {
            latest: '1.0.0-beta.1',
            next: '2.0.0-beta.1',
            alpha: '2.0.0-alpha.1',
            canary: '2.0.0-canary.1',
          },
          time: {
            '2.0.0-canary.1': '2024-04-01T00:00:00.000Z',
            '2.0.0-beta.1': '2024-03-01T00:00:00.000Z',
            '2.0.0-alpha.1': '2024-02-01T00:00:00.000Z',
            '1.0.0-beta.1': '2024-01-01T00:00:00.000Z',
          },
          releaseLines: summary([], [], 4),
        },
      })

      const versions = component
        .findAll('a')
        .filter(isVersionLink)
        .map(link => link.text())
      expect(versions).toEqual(['2.0.0-canary.1', '2.0.0-beta.1', '1.0.0-beta.1'])
      expect(component.find('[data-testid="prereleases-section-button"]').exists()).toBe(true)
    })

    it('does not show the prereleases section for packages without prereleases', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: { '2.0.0': createVersion('2.0.0') },
          distTags: { latest: '2.0.0' },
          time: { '2.0.0': '2024-01-01T00:00:00.000Z' },
          releaseLines: summary([['2', '2.0.0']]),
        },
      })

      expect(component.find('[data-testid="prereleases-section-button"]').exists()).toBe(false)
    })
  })

  describe('loading states', () => {
    it('shows loading spinner when fetching versions', async () => {
      // Create a promise that won't resolve immediately
      const { promise, resolve } = Promise.withResolvers<unknown[]>()
      mockFetchAllPackageVersions.mockReturnValue(promise)

      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '1.0.0': createVersion('1.0.0'),
          },
          distTags: { latest: '1.0.0' },
          time: { '1.0.0': '2024-01-15T12:00:00.000Z' },
        },
      })

      // Click expand
      const expandButton = component.find('[data-testid="tag-expand-button"]')
      await expandButton.trigger('click')

      // Should show loading spinner (animate-spin class)
      await vi.waitFor(() => {
        expect(component.find('[data-testid="loading-spinner"]').exists()).toBe(true)
      })

      // Resolve the promise to clean up
      resolve([])
    })
  })

  describe('accessibility', () => {
    it('expand buttons have aria-expanded attribute', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '1.0.0': createVersion('1.0.0'),
          },
          distTags: { latest: '1.0.0' },
          time: { '1.0.0': '2024-01-15T12:00:00.000Z' },
        },
      })

      const expandButtons = component.findAll('button[aria-expanded]')
      expect(expandButtons.length).toBeGreaterThan(0)
      for (const button of expandButtons) {
        expect(['true', 'false']).toContain(button.attributes('aria-expanded'))
      }
    })

    it('expand buttons have aria-label attribute', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '1.0.0': createVersion('1.0.0'),
          },
          distTags: { latest: '1.0.0' },
          time: { '1.0.0': '2024-01-15T12:00:00.000Z' },
        },
      })

      const expandButton = component.find('[data-testid="tag-expand-button"]')
      expect(expandButton.exists()).toBe(true)
      expect(expandButton.attributes('aria-label')).toMatch(/Expand|Collapse/)
    })

    it('expand buttons have visible focus states', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '1.0.0': createVersion('1.0.0'),
          },
          distTags: { latest: '1.0.0' },
          time: { '1.0.0': '2024-01-15T12:00:00.000Z' },
        },
      })

      const expandButton = component.find('button[aria-expanded]')
      expect(expandButton.classes().some(c => c.includes('focus-visible'))).toBe(true)
    })

    it('icons have aria-hidden attribute', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '1.0.0': createVersion('1.0.0'),
          },
          distTags: { latest: '1.0.0' },
          time: { '1.0.0': '2024-01-15T12:00:00.000Z' },
        },
      })

      // Find chevron icons inside buttons
      const chevronIcons = component.findAll('button span.i-lucide\\:chevron-right')
      expect(chevronIcons.length).toBeGreaterThan(0)
      for (const icon of chevronIcons) {
        expect(icon.attributes('aria-hidden')).toBe('true')
      }
    })
  })

  describe('semver range filter', () => {
    const multiVersionProps = {
      packageName: 'test-package',
      versions: {
        '3.0.0': createVersion('3.0.0'),
        '2.1.0': createVersion('2.1.0'),
        '2.0.0': createVersion('2.0.0'),
        '1.0.0': createVersion('1.0.0'),
      },
      distTags: {
        latest: '3.0.0',
        stable: '2.1.0',
        legacy: '1.0.0',
      },
      time: {
        '3.0.0': '2024-04-01T00:00:00.000Z',
        '2.1.0': '2024-03-01T00:00:00.000Z',
        '2.0.0': '2024-02-01T00:00:00.000Z',
        '1.0.0': '2024-01-01T00:00:00.000Z',
      },
    }

    it('renders the filter input', async () => {
      const component = await mountSuspended(PackageVersions, { props: multiVersionProps })

      const input = component.find('input[type="text"]')
      expect(input.exists()).toBe(true)
      expect(input.attributes('placeholder')).toContain('semver')
    })

    it('filters release lines by semver range', async () => {
      const component = await mountSuspended(PackageVersions, { props: multiVersionProps })

      const input = component.find('input[type="text"]')
      await input.setValue('^2.0.0')

      // 2.1.0 matches ^2.0.0, so the 2.x line should be visible
      const text = component.text()
      expect(text).toContain('2.1.0')
      // 3.0.0 does NOT match ^2.0.0
      // Find version links (exclude anchor and external links)
      const versionLinks = component.findAll('a').filter(isVersionLink)
      const versions = versionLinks.map(l => l.text())
      expect(versions).not.toContain('3.0.0')
    })

    it('filters known versions of older lines when the full list fails to load', async () => {
      mockFetchAllPackageVersions.mockRejectedValue(new Error('Network error'))
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: { '3.0.0': createVersion('3.0.0'), '1.0.0': createVersion('1.0.0') },
          distTags: { latest: '3.0.0', legacy: '1.0.0' },
          time: {
            '3.0.0': '2024-03-01T00:00:00.000Z',
            '1.0.0': '2024-01-01T00:00:00.000Z',
          },
          releaseLines: summary([['3', '3.0.0']], ['2', '1']),
        },
      })

      await component.find('input[type="text"]').setValue('1.0.0')

      await vi.waitFor(() => {
        const versions = component
          .findAll('a')
          .filter(isVersionLink)
          .map(l => l.text())
        expect(versions).toEqual(['1.0.0'])
      })
    })

    it('filters the known versions of a line when the full list fails to load', async () => {
      mockFetchAllPackageVersions.mockRejectedValue(new Error('Network error'))
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: { '1.1.0': createVersion('1.1.0'), '1.0.0': createVersion('1.0.0') },
          distTags: { latest: '1.1.0' },
          time: {
            '1.1.0': '2024-02-01T00:00:00.000Z',
            '1.0.0': '2024-01-01T00:00:00.000Z',
          },
          releaseLines: summary([['1', '1.1.0']]),
        },
      })

      await component.find('input[type="text"]').setValue('1.0.0')

      await vi.waitFor(() => {
        const versions = component
          .findAll('a')
          .filter(isVersionLink)
          .map(l => l.text())
        expect(versions).toContain('1.0.0')
        expect(versions).not.toContain('1.1.0')
      })
    })

    it('shows "no matches" message when no versions match', async () => {
      const component = await mountSuspended(PackageVersions, { props: multiVersionProps })

      const input = component.find('input[type="text"]')
      await input.setValue('^99.0.0')

      expect(component.text()).toContain('No versions match this range')
    })

    it('no matches message has aria-live for screen readers', async () => {
      const component = await mountSuspended(PackageVersions, { props: multiVersionProps })

      const input = component.find('input[type="text"]')
      await input.setValue('^99.0.0')

      const noMatchesEl = component.find('[role="status"]')
      expect(noMatchesEl.exists()).toBe(true)
      expect(noMatchesEl.attributes('aria-live')).toBe('polite')
    })

    it('shows all versions when filter is cleared', async () => {
      const component = await mountSuspended(PackageVersions, { props: multiVersionProps })

      const input = component.find('input[type="text"]')
      await input.setValue('^2.0.0')
      await input.setValue('')

      // All release lines should be visible again
      const text = component.text()
      expect(text).toContain('3.0.0')
      expect(text).toContain('2.1.0')
      expect(text).toContain('1.0.0')
    })

    it('shows invalid range indicator for bad input', async () => {
      const component = await mountSuspended(PackageVersions, { props: multiVersionProps })

      const input = component.find('input[type="text"]')
      await input.setValue('not-a-range!!!')

      // Error message should appear
      const errorEl = component.find('#semver-filter-error')
      expect(errorEl.exists()).toBe(true)
      expect(errorEl.attributes('role')).toBe('alert')

      // Input should be marked invalid
      expect(input.attributes('aria-invalid')).toBe('true')
      expect(input.attributes('aria-describedby')).toBe('semver-filter-error')
    })

    it('does not show invalid range indicator for valid input', async () => {
      const component = await mountSuspended(PackageVersions, { props: multiVersionProps })

      const input = component.find('input[type="text"]')
      await input.setValue('^2.0.0')

      expect(component.find('#semver-filter-error').exists()).toBe(false)
      expect(input.attributes('aria-invalid')).toBeUndefined()
    })

    it('does not show invalid range indicator when input is empty', async () => {
      const component = await mountSuspended(PackageVersions, { props: multiVersionProps })

      const input = component.find('input[type="text"]')
      await input.setValue('')

      expect(component.find('#semver-filter-error').exists()).toBe(false)
    })

    it('filters expanded line versions', async () => {
      mockFetchAllPackageVersions.mockResolvedValue([
        {
          version: '3.0.0',
          time: '2024-04-01T00:00:00.000Z',
          trustStatus: { provenance: false, trustedPublisher: false, stagedPublish: false },
        },
        {
          version: '2.1.0',
          time: '2024-03-01T00:00:00.000Z',
          trustStatus: { provenance: false, trustedPublisher: false, stagedPublish: false },
        },
        {
          version: '2.0.0',
          time: '2024-02-01T00:00:00.000Z',
          trustStatus: { provenance: false, trustedPublisher: false, stagedPublish: false },
        },
        {
          version: '1.0.0',
          time: '2024-01-01T00:00:00.000Z',
          trustStatus: { provenance: false, trustedPublisher: false, stagedPublish: false },
        },
      ])

      const component = await mountSuspended(PackageVersions, { props: multiVersionProps })

      // Expand the 2.x line (2.1.0)
      const expandButtons = component.findAll('[data-testid="tag-expand-button"]')
      const lineButton = expandButtons.find(btn => btn.attributes('aria-label') === 'Expand 2.x')
      expect(lineButton?.exists()).toBe(true)
      await lineButton!.trigger('click')
      await vi.waitFor(() => {
        expect(mockFetchAllPackageVersions).toHaveBeenCalled()
      })

      // Now filter to only 2.1.x
      const input = component.find('input[type="text"]')
      await input.setValue('~2.1.0')

      // 2.0.0 should not appear in the expanded list
      await vi.waitFor(() => {
        const versionLinks = component.findAll('a').filter(isVersionLink)
        const versions = versionLinks.map(l => l.text())
        expect(versions).not.toContain('2.0.0')
      })
    })

    it('loads all versions when a valid semver filter is entered', async () => {
      mockFetchAllPackageVersions.mockResolvedValue([
        {
          version: '3.5.0',
          time: '2024-04-01T00:00:00.000Z',
          trustStatus: { provenance: false, trustedPublisher: false, stagedPublish: false },
        },
        {
          version: '3.4.0',
          time: '2024-03-01T00:00:00.000Z',
          trustStatus: { provenance: false, trustedPublisher: false, stagedPublish: false },
        },
        {
          version: '3.3.0',
          time: '2024-02-01T00:00:00.000Z',
          trustStatus: { provenance: false, trustedPublisher: false, stagedPublish: false },
        },
        {
          version: '2.0.0',
          time: '2024-01-15T00:00:00.000Z',
          trustStatus: { provenance: false, trustedPublisher: false, stagedPublish: false },
        },
        {
          version: '1.0.0',
          time: '2024-01-01T00:00:00.000Z',
          trustStatus: { provenance: false, trustedPublisher: false, stagedPublish: false },
        },
      ])

      // Only provide latest in props (simulating initial SSR payload)
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '3.5.0': createVersion('3.5.0'),
          },
          distTags: { latest: '3.5.0' },
          time: { '3.5.0': '2024-04-01T00:00:00.000Z' },
        },
      })

      // Filter for a version in the same release line as latest
      const input = component.find('input[type="text"]')
      await input.setValue('~3.4.0')

      // Should trigger loading all versions
      await vi.waitFor(() => {
        expect(mockFetchAllPackageVersions).toHaveBeenCalledWith('test-package')
      })

      // After loading, 3.4.0 heads the filtered 3.x line
      await vi.waitFor(() => {
        const versionLinks = component.findAll('a').filter(isVersionLink)
        const versions = versionLinks.map(l => l.text())
        expect(versions).toContain('3.4.0')
      })
    })

    it('does not load all versions for invalid semver filter', async () => {
      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '3.0.0': createVersion('3.0.0'),
          },
          distTags: { latest: '3.0.0' },
          time: { '3.0.0': '2024-04-01T00:00:00.000Z' },
        },
      })

      const input = component.find('input[type="text"]')
      await input.setValue('not-a-range!!!')

      // Should NOT trigger loading
      expect(mockFetchAllPackageVersions).not.toHaveBeenCalled()
    })

    it('only fetches versions once across multiple filter changes', async () => {
      mockFetchAllPackageVersions.mockResolvedValue([
        {
          version: '3.0.0',
          time: '2024-04-01T00:00:00.000Z',
          trustStatus: { provenance: false, trustedPublisher: false, stagedPublish: false },
        },
        {
          version: '2.0.0',
          time: '2024-02-01T00:00:00.000Z',
          trustStatus: { provenance: false, trustedPublisher: false, stagedPublish: false },
        },
        {
          version: '1.0.0',
          time: '2024-01-01T00:00:00.000Z',
          trustStatus: { provenance: false, trustedPublisher: false, stagedPublish: false },
        },
      ])

      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '3.0.0': createVersion('3.0.0'),
          },
          distTags: { latest: '3.0.0' },
          time: { '3.0.0': '2024-04-01T00:00:00.000Z' },
        },
      })

      const input = component.find('input[type="text"]')

      // First valid filter triggers fetch
      await input.setValue('^1.0.0')
      await vi.waitFor(() => {
        expect(mockFetchAllPackageVersions).toHaveBeenCalledTimes(1)
      })

      // Subsequent filter changes should NOT fetch again
      await input.setValue('^2.0.0')
      await input.setValue('~3.0.0')
      await input.setValue('>=1.0.0')

      expect(mockFetchAllPackageVersions).toHaveBeenCalledTimes(1)
    })

    it('filters lines that are not visible without a filter', async () => {
      mockFetchAllPackageVersions.mockResolvedValue([
        {
          version: '3.0.0',
          time: '2024-04-01T00:00:00.000Z',
          trustStatus: { provenance: false, trustedPublisher: false, stagedPublish: false },
        },
        {
          version: '2.1.0',
          time: '2024-03-01T00:00:00.000Z',
          trustStatus: { provenance: false, trustedPublisher: false, stagedPublish: false },
        },
        {
          version: '2.0.0',
          time: '2024-02-01T00:00:00.000Z',
          trustStatus: { provenance: false, trustedPublisher: false, stagedPublish: false },
        },
        {
          version: '1.0.0',
          time: '2024-01-01T00:00:00.000Z',
          trustStatus: { provenance: false, trustedPublisher: false, stagedPublish: false },
        },
        {
          version: '0.5.0',
          time: '2023-06-01T00:00:00.000Z',
          trustStatus: { provenance: false, trustedPublisher: false, stagedPublish: false },
        },
      ])

      const component = await mountSuspended(PackageVersions, { props: multiVersionProps })

      const input = component.find('input[type="text"]')
      await input.setValue('<2.0.0')

      await vi.waitFor(() => {
        const versions = component
          .findAll('a')
          .filter(isVersionLink)
          .map(link => link.text())
        expect(versions).toEqual(['1.0.0', '0.5.0'])
      })

      await input.setValue('>=2.0.0')

      await vi.waitFor(() => {
        expect(component.text()).not.toContain('0.5.0')
      })
    })

    it('does not show latest tag when it does not match the filter', async () => {
      const component = await mountSuspended(PackageVersions, { props: multiVersionProps })

      const input = component.find('input[type="text"]')
      await input.setValue('^1.0.0 <2.0.0')

      const versionLinks = component.findAll('a').filter(isVersionLink)
      const versions = versionLinks.map(l => l.text())

      // 3.0.0 is latest but does NOT match the filter
      expect(versions).not.toContain('3.0.0')
      // 1.0.0 does match
      expect(versions).toContain('1.0.0')
    })
  })

  describe('error handling', () => {
    it('handles fetch errors gracefully', async () => {
      mockFetchAllPackageVersions.mockRejectedValue(new Error('Network error'))

      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '1.0.0': createVersion('1.0.0'),
          },
          distTags: { latest: '1.0.0' },
          time: { '1.0.0': '2024-01-15T12:00:00.000Z' },
        },
      })

      // Click expand
      const expandButton = component.find('[data-testid="tag-expand-button"]')
      await expandButton.trigger('click')

      // Wait for error to be logged
      await vi.waitFor(() => {
        expect(consoleSpy).toHaveBeenCalledWith('Failed to load versions:', expect.any(Error))
      })

      consoleSpy.mockRestore()
    })

    it('says that the list may be incomplete until a retry succeeds', async () => {
      mockFetchAllPackageVersions
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce([
          versionInfo('1.1.0', '2024-02-01T00:00:00.000Z'),
          versionInfo('1.0.0', '2024-01-01T00:00:00.000Z'),
        ])
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: { '1.1.0': createVersion('1.1.0') },
          distTags: { latest: '1.1.0' },
          time: { '1.1.0': '2024-02-01T00:00:00.000Z' },
          releaseLines: summary([['1', '1.1.0']]),
        },
      })
      const loadError = () => component.find('[data-testid="versions-load-error"]')
      const toggle = () => component.find('[data-testid="tag-expand-button"]').trigger('click')

      expect(loadError().exists()).toBe(false)

      await toggle()
      await vi.waitFor(() => expect(loadError().attributes('role')).toBe('alert'))

      await toggle()
      expect(loadError().exists()).toBe(false)

      await toggle()
      await vi.waitFor(() => expect(component.text()).toContain('1.0.0'))
      expect(loadError().exists()).toBe(false)

      consoleSpy.mockRestore()
    })
  })

  describe('caching behavior', () => {
    it('only fetches versions once when expanding multiple lines', async () => {
      mockFetchAllPackageVersions.mockResolvedValue([
        {
          version: '2.0.0',
          time: '2024-01-15T12:00:00.000Z',
          trustStatus: { provenance: false, trustedPublisher: false, stagedPublish: false },
        },
        {
          version: '1.0.0',
          time: '2024-01-10T12:00:00.000Z',
          trustStatus: { provenance: false, trustedPublisher: false, stagedPublish: false },
        },
      ])

      const component = await mountSuspended(PackageVersions, {
        props: {
          packageName: 'test-package',
          versions: {
            '2.0.0': createVersion('2.0.0'),
            '1.0.0': createVersion('1.0.0'),
          },
          distTags: {
            latest: '2.0.0',
            stable: '1.0.0',
          },
          time: {
            '2.0.0': '2024-01-15T12:00:00.000Z',
            '1.0.0': '2024-01-10T12:00:00.000Z',
          },
        },
      })

      // Expand first line
      const expandButtons = component.findAll('[data-testid="tag-expand-button"]')
      await expandButtons[0]?.trigger('click')

      await vi.waitFor(() => {
        expect(mockFetchAllPackageVersions).toHaveBeenCalledTimes(1)
      })

      // Expand second line - should not fetch again
      const updatedButtons = component.findAll('[data-testid="tag-expand-button"]')
      if (updatedButtons[1]) {
        await updatedButtons[1].trigger('click')
      }

      // Should still only have been called once
      expect(mockFetchAllPackageVersions).toHaveBeenCalledTimes(1)
    })
  })
})
