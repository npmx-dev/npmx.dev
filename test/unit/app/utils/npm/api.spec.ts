import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { fetchAllPackageVersions } from '~/utils/npm/api'

const mockGetVersions = vi.hoisted(() => vi.fn())
vi.mock('fast-npm-meta', () => ({ getVersions: mockGetVersions }))

const RESPONSE = { versionsMeta: { '1.0.0': {}, '1.1.0': {} } }

describe('fetchAllPackageVersions', () => {
  beforeEach(() => {
    mockGetVersions.mockReset()
  })

  it('reuses a successful request', async () => {
    mockGetVersions.mockResolvedValue(RESPONSE)

    const versions = await fetchAllPackageVersions('successful-package')
    await fetchAllPackageVersions('successful-package')

    expect(versions.map(({ version }) => version)).toEqual(['1.1.0', '1.0.0'])
    expect(mockGetVersions).toHaveBeenCalledTimes(1)
  })

  it('retries after a failed request', async () => {
    mockGetVersions.mockRejectedValueOnce(new Error('Network error'))
    mockGetVersions.mockResolvedValueOnce(RESPONSE)

    await expect(fetchAllPackageVersions('failed-package')).rejects.toThrow('Network error')
    await expect(fetchAllPackageVersions('failed-package')).resolves.toHaveLength(2)
  })
})
