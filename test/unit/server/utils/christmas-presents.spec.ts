import type { MerryChristmasPresent } from '#shared/schemas/christmas'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const fetchMock = vi.hoisted(() => vi.fn())
vi.mock('ofetch', async importOriginal => ({
  ...(await importOriginal<Record<string, unknown>>()),
  $fetch: fetchMock,
}))

const { CHRISTMAS_PRESENT_COUNT, fetchChristmasPresents, pickVariedPresents } =
  await import('#server/utils/christmas-presents')

function createGiftId(index: number) {
  return index.toString(16).padStart(20, '0')
}

function createParty(login: string) {
  return { login, avatarUrl: `https://avatars.githubusercontent.com/u/${login.length}?v=4` }
}

function createPresent(
  index: number,
  { from = 'sponsor', to = `maintainer-${index}`, isNew = false } = {} as {
    from?: string | null
    isNew?: boolean
    to?: string
  },
) {
  const base = {
    id: createGiftId(index),
    kind: 'present' as const,
    placedAt: '2026-12-02T00:00:00.000Z',
    to: { ...createParty(to), type: 'User' },
  }

  return from === null
    ? { ...base, anonymous: true as const }
    : {
        ...base,
        anonymous: false as const,
        from: { ...createParty(from), type: 'User' },
        since: 2023,
        isNew,
      }
}

function toPresents(presents: ReturnType<typeof createPresent>[]) {
  return presents as unknown as MerryChristmasPresent[]
}

function createPage(items: unknown[]) {
  return { items, nextCursor: null }
}

afterAll(() => {
  vi.unstubAllGlobals()
})

describe('fetchChristmasPresents', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  it('picks from a random run of presents and links each to its page', async () => {
    fetchMock.mockResolvedValueOnce(
      createPage(Array.from({ length: 100 }, (_, index) => createPresent(index))),
    )

    const presents = await fetchChristmasPresents()

    expect(fetchMock).toHaveBeenCalledOnce()
    const [url, { query }] = fetchMock.mock.calls[0]!
    expect(url).toBe('https://merrychristmas.dev/api/gifts')
    expect(query).toMatchObject({ kind: 'present', limit: 100 })
    expect(query.cursor).toMatch(/^[0-9a-f]{20}$/)
    expect(presents).toHaveLength(CHRISTMAS_PRESENT_COUNT)
    expect(presents[0]).toEqual({
      id: createGiftId(0),
      url: `https://merrychristmas.dev/gift/${createGiftId(0)}`,
      to: {
        login: 'maintainer-0',
        avatarUrl: 'https://avatars.githubusercontent.com/u/12?v=4&s=40',
      },
      from: { login: 'sponsor', avatarUrl: 'https://avatars.githubusercontent.com/u/7?v=4&s=40' },
      since: 2023,
      isNew: false,
    })
  })

  it('tops up from the start of the list when the random run reaches the end', async () => {
    fetchMock
      .mockResolvedValueOnce(createPage([createPresent(1), createPresent(2)]))
      .mockResolvedValueOnce(createPage([createPresent(1), createPresent(3)]))

    const presents = await fetchChristmasPresents()

    expect(fetchMock.mock.calls[1]![1].query).toEqual({
      kind: 'present',
      limit: 98,
      cursor: undefined,
    })
    expect(presents.map(present => present.to.login)).toEqual([
      'maintainer-1',
      'maintainer-2',
      'maintainer-3',
    ])
  })

  it('shows an anonymous present as coming from Santa', async () => {
    fetchMock.mockResolvedValueOnce(createPage([createPresent(7, { from: null })]))
    fetchMock.mockResolvedValueOnce(createPage([]))

    const [present] = await fetchChristmasPresents()

    expect(present).toMatchObject({ from: null, since: null, isNew: false })
  })

  it('skips presents it cannot safely link or show', async () => {
    fetchMock.mockResolvedValueOnce(
      createPage([
        { ...createPresent(1), id: '../../admin' },
        {
          ...createPresent(2),
          to: { login: 'someone', avatarUrl: 'https://tracker.example/pixel.gif' },
        },
        createPresent(3),
      ]),
    )
    fetchMock.mockResolvedValueOnce(createPage([]))

    const presents = await fetchChristmasPresents()

    expect(presents.map(present => present.id)).toEqual([createGiftId(3)])
  })

  it('keeps the first page when the top-up fails', async () => {
    fetchMock
      .mockResolvedValueOnce(createPage([createPresent(1), createPresent(2)]))
      .mockRejectedValueOnce(new Error('fetch failed'))

    const presents = await fetchChristmasPresents()

    expect(presents.map(present => present.to.login)).toEqual(['maintainer-1', 'maintainer-2'])
  })

  it('throws when merrychristmas.dev cannot be reached so the failure is not cached', async () => {
    fetchMock.mockRejectedValueOnce(new Error('fetch failed'))

    await expect(fetchChristmasPresents()).rejects.toThrow('fetch failed')
  })
})

describe('pickVariedPresents', () => {
  it('takes presents from each sender in turn', () => {
    const presents = toPresents([
      ...Array.from({ length: 6 }, (_, index) => createPresent(index, { from: 'danielroe' })),
      createPresent(10, { from: 'patak-cat' }),
      createPresent(11, { from: 'patak-cat' }),
      createPresent(12, { from: 'atinux' }),
      createPresent(13, { from: null }),
    ])

    const senders = pickVariedPresents(presents, 6).map(present =>
      present.anonymous ? 'Santa' : present.from.login,
    )

    expect(senders).toEqual(['danielroe', 'patak-cat', 'atinux', 'Santa', 'danielroe', 'patak-cat'])
  })

  it('gives each person at most one present', () => {
    const presents = toPresents([
      createPresent(1, { from: 'danielroe', to: 'sxzz' }),
      createPresent(2, { from: 'patak-cat', to: 'SXZZ' }),
      createPresent(3, { from: 'patak-cat', to: 'antfu' }),
    ])

    expect(pickVariedPresents(presents, 3).map(present => present.to.login)).toEqual([
      'sxzz',
      'antfu',
    ])
  })

  it('leads with a present that is new this Christmas', () => {
    const presents = toPresents([
      createPresent(1, { from: 'danielroe' }),
      createPresent(2, { from: 'patak-cat' }),
      createPresent(3, { from: 'jycouet', isNew: true }),
      createPresent(4, { from: 'jycouet' }),
    ])

    expect(pickVariedPresents(presents, 4).map(present => present.id)).toEqual([
      createGiftId(3),
      createGiftId(1),
      createGiftId(2),
      createGiftId(4),
    ])
  })
})
