import { compare, isStable } from 'verkit'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

function createPackage(
  name: string,
  time: Record<string, string>,
  distTags: Record<string, string> = {},
): SlimPackument {
  // `latest` defaults to the latest stable version available
  const latest =
    Object.keys(time)
      .filter(version => isStable(version))
      .sort((a, b) => compare(a, b))
      .at(-1) ?? '1.0.0'

  return {
    '_id': name,
    'name': name,
    'dist-tags': { latest, ...distTags },
    'time': { created: '2020-01-01', ...time },
    'versions': {},
    'requestedVersion': null,
  } as SlimPackument
}

function createInstallSize(
  name: string,
  overrides: Partial<InstallSizeResult> = {},
): InstallSizeResult {
  return {
    package: name,
    version: '1.0.0',
    selfSize: 1000,
    totalSize: 5000,
    dependencyCount: 3,
    dependencies: [],
    ...overrides,
  }
}

function createPackumentVersion(version: string): Packument['versions'][string] {
  return {
    _id: `trimmed-pkg@${version}`,
    name: 'trimmed-pkg',
    version,
    dist: { shasum: version, tarball: `https://example.test/${version}.tgz`, signatures: [] },
  } as unknown as Packument['versions'][string]
}

describe('useInstallSizeDiff', () => {
  let fetchSpy: ReturnType<typeof vi.fn>

  beforeEach(() => {
    fetchSpy = vi.fn().mockResolvedValue(createInstallSize('test'))
    vi.stubGlobal('$fetch', fetchSpy)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('comparisonVersion', () => {
    it('selects the semver-previous stable version', () => {
      const pkg = createPackage('test', {
        '1.0.0': '2020-01-01',
        '1.1.0': '2021-01-01',
        '1.2.0': '2022-01-01',
      })

      const { comparisonVersion } = useInstallSizeDiff('test', '1.2.0', pkg, null)
      expect(comparisonVersion.value).toBe('1.1.0')
    })

    it('returns null for the first ever stable version', () => {
      const pkg = createPackage('test', { '1.0.0': '2020-01-01' })

      const { comparisonVersion } = useInstallSizeDiff('test', '1.0.0', pkg, null)
      expect(comparisonVersion.value).toBeNull()
    })

    it('returns null for the second stable version (no baseline for first)', () => {
      const pkg = createPackage('test', {
        '1.0.0': '2020-01-01',
        '1.1.0': '2021-01-01',
      })

      const { comparisonVersion } = useInstallSizeDiff('test', '1.1.0', pkg, null)
      expect(comparisonVersion.value).toBeNull()
    })

    it('skips prerelease versions when finding previous stable', () => {
      const pkg = createPackage('test', {
        '0.9.0': '2019-01-01',
        '1.0.0': '2020-01-01',
        '2.0.0-beta.1': '2021-01-01',
        '2.0.0-beta.2': '2021-06-01',
        '2.0.0': '2022-01-01',
      })

      const { comparisonVersion } = useInstallSizeDiff('test', '2.0.0', pkg, null)
      expect(comparisonVersion.value).toBe('1.0.0')
    })

    it('compares a prerelease against the previous stable version', () => {
      const pkg = createPackage(
        'test',
        { '1.0.0': '2020-01-01', '2.0.0-beta.1': '2021-01-01' },
        { latest: '1.0.0', next: '2.0.0-beta.1' },
      )

      const { comparisonVersion } = useInstallSizeDiff('test', '2.0.0-beta.1', pkg, null)
      expect(comparisonVersion.value).toBe('1.0.0')
    })

    it('compares an old prerelease against the stable version before it, not latest', () => {
      const pkg = createPackage(
        'test',
        {
          '1.16.0': '2024-01-01',
          '1.17.0-alpha.0': '2024-02-01',
          '1.18.0': '2024-03-01',
          '1.50.0': '2025-01-01',
        },
        { latest: '1.50.0' },
      )

      const { comparisonVersion } = useInstallSizeDiff('test', '1.17.0-alpha.0', pkg, null)
      expect(comparisonVersion.value).toBe('1.16.0')
    })

    it('returns null for a prerelease with no prior stable versions', () => {
      const pkg = createPackage(
        'test',
        { '2.0.0-beta.1': '2021-01-01' },
        { latest: '2.0.0-beta.1' },
      )

      const { comparisonVersion } = useInstallSizeDiff('test', '2.0.0-beta.1', pkg, null)
      expect(comparisonVersion.value).toBeNull()
    })

    it('compares a prerelease against the previous prerelease in the same release line', () => {
      const pkg = createPackage(
        'test',
        {
          '8.0.0': '2024-01-01',
          '9.0.0': '2025-01-01',
          '10.0.0': '2026-01-01',
          '11.0.0-alpha.4': '2026-10-01',
          '11.0.0-alpha.5': '2026-10-05',
          '9.0.1': '2026-10-06',
          '10.0.1': '2026-10-07',
          '11.0.0-alpha.6': '2026-10-08',
        },
        { latest: '10.0.1', next: '11.0.0-alpha.6' },
      )

      const { comparisonVersion } = useInstallSizeDiff('test', '11.0.0-alpha.6', pkg, null)
      expect(comparisonVersion.value).toBe('11.0.0-alpha.5')
    })

    it('compares across prerelease channels within the same release line', () => {
      const pkg = createPackage(
        'test',
        {
          '1.0.0': '2025-01-01',
          '2.0.0-alpha.2': '2026-01-01',
          '2.0.0-beta.0': '2026-02-01',
        },
        { latest: '1.0.0', next: '2.0.0-beta.0' },
      )

      const { comparisonVersion } = useInstallSizeDiff('test', '2.0.0-beta.0', pkg, null)
      expect(comparisonVersion.value).toBe('2.0.0-alpha.2')
    })

    it('does not compare a prerelease against an unrelated older prerelease line', () => {
      const pkg = createPackage(
        'test',
        {
          '1.0.0': '2025-01-01',
          '1.1.0-alpha.1': '2025-02-01',
          '1.2.0': '2025-06-01',
          '2.0.0-beta.1': '2026-01-01',
        },
        { latest: '1.2.0', next: '2.0.0-beta.1' },
      )

      const { comparisonVersion } = useInstallSizeDiff('test', '2.0.0-beta.1', pkg, null)
      expect(comparisonVersion.value).toBe('1.2.0')
    })

    it('compares a follow-up prerelease against the prior one even without stable versions', () => {
      const pkg = createPackage(
        'test',
        {
          '2.0.0-beta.1': '2026-01-01',
          '2.0.0-beta.2': '2026-02-01',
        },
        { latest: '2.0.0-beta.2' },
      )

      const { comparisonVersion } = useInstallSizeDiff('test', '2.0.0-beta.2', pkg, null)
      expect(comparisonVersion.value).toBe('2.0.0-beta.1')
    })

    it('retains an untagged prior same-line prerelease across transformPackument trimming', () => {
      const fullPackument: Packument = {
        '_rev': '1',
        '_id': 'trimmed-pkg',
        'name': 'trimmed-pkg',
        // beta.1 is dist-tagged so it would stay in SlimPackument.time on its own,
        // while beta.2 is untagged and pushed outside the 5 most recent versions.
        'dist-tags': { latest: '1.0.5', alpha: '2.0.0-beta.1', next: '2.0.0-beta.3' },
        'time': {
          'created': '2026-01-01T00:00:00.000Z',
          'modified': '2026-01-10T00:00:00.000Z',
          '1.0.0': '2026-01-01T00:00:00.000Z',
          '2.0.0-beta.1': '2026-01-02T00:00:00.000Z',
          '2.0.0-beta.2': '2026-01-03T00:00:00.000Z',
          '2.0.0-beta.3': '2026-01-04T00:00:00.000Z',
          '1.0.1': '2026-01-05T00:00:00.000Z',
          '1.0.2': '2026-01-06T00:00:00.000Z',
          '1.0.3': '2026-01-07T00:00:00.000Z',
          '1.0.4': '2026-01-08T00:00:00.000Z',
          '1.0.5': '2026-01-09T00:00:00.000Z',
        },
        'versions': {
          '1.0.0': createPackumentVersion('1.0.0'),
          '2.0.0-beta.1': createPackumentVersion('2.0.0-beta.1'),
          '2.0.0-beta.2': createPackumentVersion('2.0.0-beta.2'),
          '2.0.0-beta.3': createPackumentVersion('2.0.0-beta.3'),
          '1.0.1': createPackumentVersion('1.0.1'),
          '1.0.2': createPackumentVersion('1.0.2'),
          '1.0.3': createPackumentVersion('1.0.3'),
          '1.0.4': createPackumentVersion('1.0.4'),
          '1.0.5': createPackumentVersion('1.0.5'),
        },
      }

      const slimPkg = transformPackument(fullPackument, '2.0.0-beta.3')
      expect(slimPkg.time['2.0.0-beta.2']).toBe('2026-01-03T00:00:00.000Z')

      const { comparisonVersion } = useInstallSizeDiff('trimmed-pkg', '2.0.0-beta.3', slimPkg, null)
      expect(comparisonVersion.value).toBe('2.0.0-beta.2')
    })
  })

  describe('diff', () => {
    it('returns null when no comparison version exists', () => {
      const pkg = createPackage('test', { '1.0.0': '2020-01-01' })
      const current = createInstallSize('test', { version: '1.0.0' })

      const { diff } = useInstallSizeDiff('test', '1.0.0', pkg, current)

      expect(diff.value).toBeNull()
      expect(fetchSpy).not.toHaveBeenCalled()
    })

    it('returns null when both thresholds are not met', async () => {
      const pkg = createPackage('pkg-no-threshold', {
        '0.9.0': '2019-01-01',
        '1.0.0': '2020-01-01',
        '1.1.0': '2021-01-01',
      })
      const current = createInstallSize('pkg-no-threshold', {
        version: '1.1.0',
        totalSize: 5100,
        dependencyCount: 4,
      })
      fetchSpy.mockResolvedValue(
        createInstallSize('pkg-no-threshold', {
          version: '1.0.0',
          totalSize: 5000,
          dependencyCount: 3,
        }),
      )

      const { diff } = useInstallSizeDiff('pkg-no-threshold', '1.1.0', pkg, current)

      await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalled())
      expect(diff.value).toBeNull()
    })

    it('sets sizeThresholdExceeded when size increased by more than 25%', async () => {
      const pkg = createPackage('pkg-size-only', {
        '0.9.0': '2019-01-01',
        '1.0.0': '2020-01-01',
        '1.1.0': '2021-01-01',
      })
      const current = createInstallSize('pkg-size-only', {
        version: '1.1.0',
        totalSize: 7000,
        dependencyCount: 4,
      })
      fetchSpy.mockResolvedValue(
        createInstallSize('pkg-size-only', {
          version: '1.0.0',
          totalSize: 5000,
          dependencyCount: 3,
        }),
      )

      const { diff } = useInstallSizeDiff('pkg-size-only', '1.1.0', pkg, current)

      await vi.waitFor(() => expect(diff.value).not.toBeNull())
      expect(diff.value).toEqual({
        direction: 'increase',
        comparisonVersion: '1.0.0',
        sizeRatio: 0.4,
        sizeIncrease: 2000,
        currentSize: 7000,
        previousSize: 5000,
        depDiff: 1,
        currentDeps: 4,
        previousDeps: 3,
        sizeThresholdExceeded: true,
        depThresholdExceeded: false,
      })
    })

    it('sets depThresholdExceeded when more than 5 dependencies were added', async () => {
      const pkg = createPackage('pkg-deps-only', {
        '0.9.0': '2019-01-01',
        '1.0.0': '2020-01-01',
        '1.1.0': '2021-01-01',
      })
      const current = createInstallSize('pkg-deps-only', {
        version: '1.1.0',
        totalSize: 5100,
        dependencyCount: 10,
      })
      fetchSpy.mockResolvedValue(
        createInstallSize('pkg-deps-only', {
          version: '1.0.0',
          totalSize: 5000,
          dependencyCount: 3,
        }),
      )

      const { diff } = useInstallSizeDiff('pkg-deps-only', '1.1.0', pkg, current)

      await vi.waitFor(() => expect(diff.value).not.toBeNull())
      expect(diff.value).toEqual({
        direction: 'increase',
        comparisonVersion: '1.0.0',
        sizeRatio: 0.02,
        sizeIncrease: 100,
        currentSize: 5100,
        previousSize: 5000,
        depDiff: 7,
        currentDeps: 10,
        previousDeps: 3,
        sizeThresholdExceeded: false,
        depThresholdExceeded: true,
      })
    })

    it('returns correct diff values', async () => {
      const pkg = createPackage('pkg-both', {
        '0.9.0': '2019-01-01',
        '1.0.0': '2020-01-01',
        '1.1.0': '2021-01-01',
      })
      const current = createInstallSize('pkg-both', {
        version: '1.1.0',
        totalSize: 10000,
        dependencyCount: 15,
      })
      fetchSpy.mockResolvedValue(
        createInstallSize('pkg-both', { version: '1.0.0', totalSize: 5000, dependencyCount: 5 }),
      )

      const { diff } = useInstallSizeDiff('pkg-both', '1.1.0', pkg, current)

      await vi.waitFor(() => expect(diff.value).not.toBeNull())
      expect(diff.value).toEqual({
        direction: 'increase',
        comparisonVersion: '1.0.0',
        sizeRatio: 1, // 100% increase
        sizeIncrease: 5000,
        currentSize: 10000,
        previousSize: 5000,
        depDiff: 10,
        currentDeps: 15,
        previousDeps: 5,
        sizeThresholdExceeded: true,
        depThresholdExceeded: true,
      })
    })

    it('reports a decrease when size reduced, deps remained', async () => {
      const pkg = createPackage('pkg-size-win', {
        '0.9.0': '2019-01-01',
        '1.0.0': '2020-01-01',
        '1.1.0': '2021-01-01',
      })
      const current = createInstallSize('pkg-size-win', {
        version: '1.1.0',
        totalSize: 3000,
        dependencyCount: 3,
      })
      fetchSpy.mockResolvedValue(
        createInstallSize('pkg-size-win', {
          version: '1.0.0',
          totalSize: 5000,
          dependencyCount: 3,
        }),
      )

      const { diff } = useInstallSizeDiff('pkg-size-win', '1.1.0', pkg, current)

      await vi.waitFor(() => expect(diff.value).not.toBeNull())
      expect(diff.value).toEqual({
        direction: 'decrease',
        comparisonVersion: '1.0.0',
        sizeRatio: -0.4,
        sizeIncrease: -2000,
        currentSize: 3000,
        previousSize: 5000,
        depDiff: 0,
        currentDeps: 3,
        previousDeps: 3,
        sizeThresholdExceeded: true,
        depThresholdExceeded: false,
      })
    })

    it('reports a decrease when deps reduced, size remained', async () => {
      const pkg = createPackage('pkg-deps-win', {
        '0.9.0': '2019-01-01',
        '1.0.0': '2020-01-01',
        '1.1.0': '2021-01-01',
      })
      const current = createInstallSize('pkg-deps-win', {
        version: '1.1.0',
        totalSize: 5000,
        dependencyCount: 3,
      })
      fetchSpy.mockResolvedValue(
        createInstallSize('pkg-deps-win', {
          version: '1.0.0',
          totalSize: 5000,
          dependencyCount: 10,
        }),
      )

      const { diff } = useInstallSizeDiff('pkg-deps-win', '1.1.0', pkg, current)

      await vi.waitFor(() => expect(diff.value).not.toBeNull())
      expect(diff.value).toEqual({
        direction: 'decrease',
        comparisonVersion: '1.0.0',
        sizeRatio: 0,
        sizeIncrease: 0,
        currentSize: 5000,
        previousSize: 5000,
        depDiff: -7,
        currentDeps: 3,
        previousDeps: 10,
        sizeThresholdExceeded: false,
        depThresholdExceeded: true,
      })
    })

    it('does not celebrate when any metric increased', async () => {
      const pkg = createPackage('pkg-mixed', {
        '0.9.0': '2019-01-01',
        '1.0.0': '2020-01-01',
        '1.1.0': '2021-01-01',
      })
      const current = createInstallSize('pkg-mixed', {
        version: '1.1.0',
        totalSize: 5500,
        dependencyCount: 3,
      })
      fetchSpy.mockResolvedValue(
        createInstallSize('pkg-mixed', {
          version: '1.0.0',
          totalSize: 5000,
          dependencyCount: 10,
        }),
      )

      const { diff } = useInstallSizeDiff('pkg-mixed', '1.1.0', pkg, current)

      await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalled())
      expect(diff.value).toBeNull()
    })

    it('reports increases even when the other metric decreased', async () => {
      const pkg = createPackage('pkg-size-up-deps-down', {
        '0.9.0': '2019-01-01',
        '1.0.0': '2020-01-01',
        '1.1.0': '2021-01-01',
      })
      const current = createInstallSize('pkg-size-up-deps-down', {
        version: '1.1.0',
        totalSize: 7000,
        dependencyCount: 3,
      })
      fetchSpy.mockResolvedValue(
        createInstallSize('pkg-size-up-deps-down', {
          version: '1.0.0',
          totalSize: 5000,
          dependencyCount: 10,
        }),
      )

      const { diff } = useInstallSizeDiff('pkg-size-up-deps-down', '1.1.0', pkg, current)

      await vi.waitFor(() => expect(diff.value).not.toBeNull())
      expect(diff.value?.direction).toBe('increase')
      expect(diff.value?.sizeThresholdExceeded).toBe(true)
      expect(diff.value?.depThresholdExceeded).toBe(false)
    })

    it('returns null when decreases are below the decrease threshold', async () => {
      const pkg = createPackage('pkg-small-wins', {
        '0.9.0': '2019-01-01',
        '1.0.0': '2020-01-01',
        '1.1.0': '2021-01-01',
      })
      const current = createInstallSize('pkg-small-wins', {
        version: '1.1.0',
        totalSize: 4500,
        dependencyCount: 3,
      })
      fetchSpy.mockResolvedValue(
        createInstallSize('pkg-small-wins', {
          version: '1.0.0',
          totalSize: 5000,
          dependencyCount: 5,
        }),
      )

      const { diff } = useInstallSizeDiff('pkg-small-wins', '1.1.0', pkg, current)

      await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalled())
      expect(diff.value).toBeNull()
    })
  })

  describe('fetch behavior', () => {
    it('reads the comparison version with frozen history', async () => {
      const pkg = createPackage('my-pkg', {
        '0.9.0': '2019-01-01',
        '1.0.0': '2020-01-01',
        '1.1.0': '2021-01-01',
      })
      const current = createInstallSize('my-pkg', { version: '1.1.0', totalSize: 7000 })
      fetchSpy.mockResolvedValue(createInstallSize('my-pkg', { version: '1.0.0', totalSize: 5000 }))

      useInstallSizeDiff('my-pkg', '1.1.0', pkg, current)

      await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalled())
      // Resolved against today's registry, 1.0.0 would be handed whatever
      // dependency releases shipped alongside 1.1.0, hiding the difference.
      expect(fetchSpy.mock.calls[0]?.[0]).toBe(
        '/api/registry/install-size/my-pkg/v/1.0.0?frozen-history=true',
      )
    })

    it('reuses the current size for latest instead of re-reading it', async () => {
      const pkg = createPackage('my-pkg', {
        '0.9.0': '2019-01-01',
        '1.0.0': '2020-01-01',
        '1.1.0': '2021-01-01',
      })
      const current = createInstallSize('my-pkg', { version: '1.1.0', totalSize: 7000 })
      fetchSpy.mockResolvedValue(createInstallSize('my-pkg', { version: '1.0.0', totalSize: 5000 }))

      useInstallSizeDiff('my-pkg', '1.1.0', pkg, current)

      // `latest` resolves the same either way, so only the comparison is read.
      await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalled())
      expect(fetchSpy).toHaveBeenCalledTimes(1)
    })

    it('re-reads an older version so both sides share a resolution mode', async () => {
      const pkg = createPackage('my-pkg', {
        '0.9.0': '2019-01-01',
        '1.0.0': '2020-01-01',
        '1.1.0': '2021-01-01',
        '1.2.0': '2022-01-01',
      })
      const current = createInstallSize('my-pkg', { version: '1.1.0', totalSize: 5000 })
      fetchSpy.mockImplementation((url: string) =>
        Promise.resolve(
          url.includes('/v/1.1.0')
            ? createInstallSize('my-pkg', { version: '1.1.0', totalSize: 14000 })
            : createInstallSize('my-pkg', { version: '1.0.0', totalSize: 10000 }),
        ),
      )

      const { diff } = useInstallSizeDiff('my-pkg', '1.1.0', pkg, current)

      await vi.waitFor(() => expect(diff.value).not.toBeNull())
      expect(fetchSpy.mock.calls.map(call => call[0])).toEqual(
        expect.arrayContaining([
          '/api/registry/install-size/my-pkg/v/1.0.0?frozen-history=true',
          '/api/registry/install-size/my-pkg/v/1.1.0?frozen-history=true',
        ]),
      )
      // 14000 against 10000 is the growth that actually happened. Pairing the
      // page's 5000 with a frozen 10000 would have announced a 50% saving.
      expect(diff.value?.direction).toBe('increase')
      expect(diff.value?.currentSize).toBe(14000)
      expect(diff.value?.sizeRatio).toBeCloseTo(0.4)
    })

    it('re-reads the current version when it changes but the comparison does not', async () => {
      const pkg = createPackage('my-pkg', {
        '1.0.0': '2020-01-01',
        '1.1.0': '2021-01-01',
        '2.0.0-beta.1': '2022-01-01',
        '2.1.0-beta.1': '2022-02-01',
      })
      fetchSpy.mockImplementation((url: string) => {
        if (url.includes('/v/2.0.0-beta.1'))
          return Promise.resolve(
            createInstallSize('my-pkg', { version: '2.0.0-beta.1', totalSize: 13000 }),
          )
        if (url.includes('/v/2.1.0-beta.1'))
          return Promise.resolve(
            createInstallSize('my-pkg', { version: '2.1.0-beta.1', totalSize: 14000 }),
          )
        return Promise.resolve(createInstallSize('my-pkg', { version: '1.1.0', totalSize: 10000 }))
      })
      const version = ref('2.0.0-beta.1')

      const { diff } = useInstallSizeDiff('my-pkg', version, pkg, null)
      await vi.waitFor(() => expect(diff.value?.currentSize).toBe(13000))

      // Both prereleases compare against 1.1.0, so only the current version changes.
      version.value = '2.1.0-beta.1'

      await vi.waitFor(() => expect(diff.value?.currentSize).toBe(14000))
      expect(diff.value?.comparisonVersion).toBe('1.1.0')
    })

    it('does not fetch when there is no comparison version', () => {
      const pkg = createPackage('my-pkg', { '1.0.0': '2020-01-01' })

      useInstallSizeDiff('my-pkg', '1.0.0', pkg, null)

      expect(fetchSpy).not.toHaveBeenCalled()
    })
  })
})
