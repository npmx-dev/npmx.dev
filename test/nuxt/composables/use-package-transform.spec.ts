import { describe, expect, it } from 'vite-plus/test'

function createVersion(version: string, hasAttestations = false): Packument['versions'][string] {
  return {
    _npmVersion: '10.0.0',
    // TODO (43081j): _id specifically cannot be the first key for now as it is used for determining through hackery
    // if the package was staged or not. We should remove this comment once that hackery is removed upstream.
    _id: `foo@${version}`,
    name: 'foo',
    version,
    dist: {
      shasum: version,
      tarball: `https://registry.npmjs.org/foo/-/foo-${version}.tgz`,
      signatures: [],
      ...(hasAttestations
        ? {
            attestations: {
              url: `https://example.test/${version}`,
              provenance: { predicateType: 'https://slsa.dev/provenance/v1' },
            },
          }
        : {}),
    },
  }
}

function createTrustedPublisherVersion(version: string) {
  return {
    ...createVersion(version, false),
    _npmUser: {
      name: 'github-actions',
      email: 'noreply@github.com',
      trustedPublisher: {
        id: 'github',
      },
    },
  }
}

function createTrustedPublisherWithAttestationsVersion(version: string) {
  return {
    ...createVersion(version, true),
    _npmUser: {
      name: 'github-actions',
      email: 'noreply@github.com',
      trustedPublisher: {
        id: 'github',
      },
    },
  }
}

function createStagedPublishVersion(version: string) {
  return {
    ...createVersion(version, true),
    _npmUser: {
      name: 'publisher',
      approver: { name: 'approver' },
    },
  }
}

function createPackument(
  versions: Packument['versions'],
  time: Packument['time'],
  latest: string,
): Packument {
  return {
    '_rev': '1',
    // TODO (43081j): _id specifically cannot be the first key for now as it is used for determining through hackery
    // if the package was staged or not. We should remove this comment once that hackery is removed upstream.
    '_id': 'foo',
    'name': 'foo',
    'dist-tags': { latest },
    time,
    versions,
  }
}

describe('transformPackument', () => {
  it('includes the head of every visible release line', () => {
    const versions = [
      '1.0.0',
      '1.1.0',
      '2.0.0',
      '2.1.0',
      '3.0.0',
      '3.0.1',
      '3.0.2',
      '3.0.3',
      '3.0.4',
      '3.0.5',
    ]
    const packument = createPackument(
      Object.fromEntries(versions.map(version => [version, createVersion(version)])),
      {
        created: '2026-01-01T00:00:00.000Z',
        modified: '2026-01-10T00:00:00.000Z',
        ...Object.fromEntries(
          versions.map((version, index) => [
            version,
            `2026-01-${String(index + 1).padStart(2, '0')}T00:00:00.000Z`,
          ]),
        ),
      },
      '3.0.5',
    )

    const transformed = transformPackument(packument, '3.0.5')

    expect(transformed.releaseLines).toEqual({
      computedAt: expect.any(Number),
      lines: [
        { head: '3.0.5', isDeprecated: false, key: '3', versionCount: 6 },
        { head: '2.1.0', isDeprecated: false, key: '2', versionCount: 2 },
        { head: '1.1.0', isDeprecated: false, key: '1', versionCount: 2 },
      ],
      olderKeys: [],
      prereleaseChannelCount: 0,
      splitsZeroMinors: false,
      taggedChannelVersionCounts: {},
    })
    expect(transformed.versions['2.1.0']).toBeDefined()
    expect(transformed.versions['1.1.0']).toBeDefined()
    expect(transformed.time['1.1.0']).toBe('2026-01-02T00:00:00.000Z')
    expect(transformed.versions['2.0.0']).toBeUndefined()
  })

  it('detects versions released through staged publishing', () => {
    const packument = createPackument(
      { '1.0.0': createStagedPublishVersion('1.0.0') },
      {
        'created': '2026-08-03T00:00:00.000Z',
        'modified': '2026-08-03T00:00:00.000Z',
        '1.0.0': '2026-08-03T00:00:00.000Z',
      },
      '1.0.0',
    )

    expect(transformPackument(packument, '1.0.0').versions['1.0.0']?.trustStatus).toEqual({
      provenance: true,
      trustedPublisher: false,
      stagedPublish: true,
    })
  })

  it('includes requested old version and preserves provenance on it', () => {
    const packument = createPackument(
      {
        '1.0.0': createVersion('1.0.0', true),
        '1.0.1': createVersion('1.0.1'),
        '1.0.2': createVersion('1.0.2'),
        '1.0.3': createVersion('1.0.3'),
        '1.0.4': createVersion('1.0.4'),
        '1.0.5': createVersion('1.0.5'),
        '1.0.6': createVersion('1.0.6'),
        '1.0.7': createVersion('1.0.7'),
      },
      {
        'created': '2026-01-01T00:00:00.000Z',
        'modified': '2026-01-08T00:00:00.000Z',
        '1.0.0': '2026-01-01T00:00:00.000Z',
        '1.0.1': '2026-01-02T00:00:00.000Z',
        '1.0.2': '2026-01-03T00:00:00.000Z',
        '1.0.3': '2026-01-04T00:00:00.000Z',
        '1.0.4': '2026-01-05T00:00:00.000Z',
        '1.0.5': '2026-01-06T00:00:00.000Z',
        '1.0.6': '2026-01-07T00:00:00.000Z',
        '1.0.7': '2026-01-08T00:00:00.000Z',
      },
      '1.0.7',
    )

    const transformed = transformPackument(packument, '1.0.0')

    expect(transformed.versions['1.0.0']?.trustStatus).toEqual({
      provenance: true,
      trustedPublisher: false,
      stagedPublish: false,
    })
    expect(transformed.versions['1.0.1']).toBeUndefined()
    expect(transformed.versions['1.0.2']).toBeUndefined()
    // 1.0.0 is the oldest and trusted, so the viewed version is not a downgrade
    expect(transformed.publishSecurityDowngrade).toBeNull()
  })

  it('computes no downgrade when all versions have the same trust level', () => {
    const packument = createPackument(
      {
        '1.0.0': createVersion('1.0.0'),
        '1.0.1': createVersion('1.0.1'),
        '1.0.2': createVersion('1.0.2'),
      },
      {
        'created': '2026-01-01T00:00:00.000Z',
        'modified': '2026-01-03T00:00:00.000Z',
        '1.0.0': '2026-01-01T00:00:00.000Z',
        '1.0.1': '2026-01-02T00:00:00.000Z',
        '1.0.2': '2026-01-03T00:00:00.000Z',
      },
      '1.0.2',
    )

    const transformed = transformPackument(packument, '1.0.2')

    // All versions have trustLevel 'none', so nothing to detect
    expect(transformed.publishSecurityDowngrade).toBeNull()
  })

  it('detects a downgrade when the package has mixed trust levels', () => {
    const packument = createPackument(
      {
        '1.0.0': createVersion('1.0.0', true),
        '1.0.1': createVersion('1.0.1'),
      },
      {
        'created': '2026-01-01T00:00:00.000Z',
        'modified': '2026-01-02T00:00:00.000Z',
        '1.0.0': '2026-01-01T00:00:00.000Z',
        '1.0.1': '2026-01-02T00:00:00.000Z',
      },
      '1.0.1',
    )

    const transformed = transformPackument(packument, '1.0.1')

    expect(transformed.publishSecurityDowngrade).toEqual({
      downgradedVersion: '1.0.1',
      downgradedPublishedAt: '2026-01-02T00:00:00.000Z',
      downgradedTrustLevel: 'none',
      downgradedTrustedPublisher: false,
      trustedVersion: '1.0.0',
      trustedPublishedAt: '2026-01-01T00:00:00.000Z',
      trustedTrustLevel: 'provenance',
    })
  })

  it('computes the downgrade for the requested version only', () => {
    const packument = createPackument(
      {
        '1.0.0': createVersion('1.0.0', true),
        '1.0.1': createVersion('1.0.1'),
        '1.0.2': createVersion('1.0.2', true),
      },
      {
        'created': '2026-01-01T00:00:00.000Z',
        'modified': '2026-01-03T00:00:00.000Z',
        '1.0.0': '2026-01-01T00:00:00.000Z',
        '1.0.1': '2026-01-02T00:00:00.000Z',
        '1.0.2': '2026-01-03T00:00:00.000Z',
      },
      '1.0.2',
    )

    expect(transformPackument(packument, '1.0.2').publishSecurityDowngrade).toBeNull()
    expect(transformPackument(packument, '1.0.1').publishSecurityDowngrade).toEqual({
      downgradedVersion: '1.0.1',
      downgradedPublishedAt: '2026-01-02T00:00:00.000Z',
      downgradedTrustLevel: 'none',
      downgradedTrustedPublisher: false,
      trustedVersion: '1.0.0',
      trustedPublishedAt: '2026-01-01T00:00:00.000Z',
      trustedTrustLevel: 'provenance',
    })
  })

  it('treats trustedPublisher as trust evidence for downgrade checks', () => {
    const packument = createPackument(
      {
        '1.0.0': createTrustedPublisherWithAttestationsVersion('1.0.0'),
        '1.0.1': createVersion('1.0.1'),
        '1.0.2': createVersion('1.0.2'),
      },
      {
        'created': '2026-01-01T00:00:00.000Z',
        'modified': '2026-01-03T00:00:00.000Z',
        '1.0.0': '2026-01-01T00:00:00.000Z',
        '1.0.1': '2026-01-02T00:00:00.000Z',
        '1.0.2': '2026-01-03T00:00:00.000Z',
      },
      '1.0.2',
    )

    const transformed = transformPackument(packument, '1.0.1')

    expect(transformed.versions['1.0.0']?.trustStatus).toEqual({
      provenance: true,
      trustedPublisher: true,
      stagedPublish: false,
    })
    expect(transformed.publishSecurityDowngrade?.trustedVersion).toBe('1.0.0')
  })

  it('prefers trustedPublisher trust level when both trustedPublisher and attestations exist', () => {
    const packument = createPackument(
      {
        '1.0.0': createTrustedPublisherWithAttestationsVersion('1.0.0'),
        '1.0.1': createTrustedPublisherVersion('1.0.1'),
      },
      {
        'created': '2026-01-01T00:00:00.000Z',
        'modified': '2026-01-02T00:00:00.000Z',
        '1.0.0': '2026-01-01T00:00:00.000Z',
        '1.0.1': '2026-01-02T00:00:00.000Z',
      },
      '1.0.1',
    )

    const transformed = transformPackument(packument, '1.0.1')

    expect(transformed.versions['1.0.0']?.trustStatus).toEqual({
      provenance: true,
      trustedPublisher: true,
      stagedPublish: false,
    })
  })

  // https://github.com/npmx-dev/npmx.dev/issues/1292
  it('does not flag false downgrade when trusted publisher version also has attestations', () => {
    // Trusted publishing automatically generates provenance attestations,
    // so a version with both should be classified as trustedPublisher, not provenance.
    const packument = createPackument(
      {
        '7.0.0': createTrustedPublisherWithAttestationsVersion('7.0.0'),
        '7.0.1': createTrustedPublisherWithAttestationsVersion('7.0.1'),
      },
      {
        'created': '2026-01-01T00:00:00.000Z',
        'modified': '2026-01-02T00:00:00.000Z',
        '7.0.0': '2026-01-01T00:00:00.000Z',
        '7.0.1': '2026-01-02T00:00:00.000Z',
      },
      '7.0.1',
    )

    const transformed = transformPackument(packument, '7.0.1')

    // Both versions should be trustedPublisher — no downgrade
    expect(transformed.versions['7.0.0']?.trustStatus).toEqual({
      provenance: true,
      trustedPublisher: true,
      stagedPublish: false,
    })
    expect(transformed.versions['7.0.1']?.trustStatus).toEqual({
      provenance: true,
      trustedPublisher: true,
      stagedPublish: false,
    })
    expect(transformed.publishSecurityDowngrade).toBeNull()
  })

  it('flags non-direct downgrade chain until trust is restored', () => {
    const packument = createPackument(
      {
        '2.1.0': createVersion('2.1.0', true),
        '2.1.1': createVersion('2.1.1'),
        '2.2.0': createVersion('2.2.0'),
        '2.3.0': createVersion('2.3.0'),
        '2.4.0': createVersion('2.4.0', true),
      },
      {
        'created': '2026-01-01T00:00:00.000Z',
        'modified': '2026-01-05T00:00:00.000Z',
        '2.1.0': '2026-01-01T00:00:00.000Z',
        '2.1.1': '2026-01-02T00:00:00.000Z',
        '2.2.0': '2026-01-03T00:00:00.000Z',
        '2.3.0': '2026-01-04T00:00:00.000Z',
        '2.4.0': '2026-01-05T00:00:00.000Z',
      },
      '2.4.0',
    )

    expect(transformPackument(packument, '2.1.1').publishSecurityDowngrade?.trustedVersion).toBe(
      '2.1.0',
    )
    expect(transformPackument(packument, '2.2.0').publishSecurityDowngrade?.trustedVersion).toBe(
      '2.1.0',
    )
    expect(transformPackument(packument, '2.3.0').publishSecurityDowngrade?.trustedVersion).toBe(
      '2.1.0',
    )
    expect(transformPackument(packument, '2.4.0').publishSecurityDowngrade).toBeNull()
  })
})
