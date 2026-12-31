import type {
  ChristmasPresent,
  ChristmasPresentParty,
  MerryChristmasPresent,
} from '#shared/schemas/christmas'
import { randomBytes } from 'node:crypto'
import { $fetch } from 'ofetch'
import * as v from 'valibot'
import {
  MerryChristmasGiftPageSchema,
  MerryChristmasPresentSchema,
} from '#shared/schemas/christmas'

const MERRY_CHRISTMAS_URL = 'https://merrychristmas.dev'

export const CHRISTMAS_PRESENT_COUNT = 9

const POOL_SIZE = 100

const AVATAR_SIZE = 40

export async function fetchChristmasPresents(): Promise<ChristmasPresent[]> {
  const pool = await fetchPresentPage(POOL_SIZE, createRandomGiftId())
  if (pool.length < POOL_SIZE) {
    try {
      pool.push(...(await fetchPresentPage(POOL_SIZE - pool.length)))
    } catch (error) {
      console.warn('[christmas-presents] Failed to top up presents from merrychristmas.dev:', error)
    }
  }

  const unique = new Map(pool.map(present => [present.id, present]))
  return pickVariedPresents([...unique.values()], CHRISTMAS_PRESENT_COUNT).map(toChristmasPresent)
}

export function pickVariedPresents(presents: MerryChristmasPresent[], count: number) {
  const queues = new Map<string, MerryChristmasPresent[]>()
  for (const present of presents) {
    const sender = getSenderKey(present)
    const queue = queues.get(sender)
    if (queue) queue.push(present)
    else queues.set(sender, [present])
  }

  const picked: MerryChristmasPresent[] = []
  const recipients = new Set<string>()

  function pick(queue: MerryChristmasPresent[], index: number) {
    const [present] = queue.splice(index, 1)
    if (!present) return

    picked.push(present)
    recipients.add(present.to.login.toLowerCase())
  }

  const newest = presents.find(present => !present.anonymous && present.isNew)
  if (newest) {
    const sender = getSenderKey(newest)
    const queue = queues.get(sender)!
    pick(queue, queue.indexOf(newest))
    queues.delete(sender)
    queues.set(sender, queue)
  }

  while (picked.length < count) {
    let pickedThisRound = false

    for (const queue of queues.values()) {
      if (picked.length >= count) break

      const index = queue.findIndex(present => !recipients.has(present.to.login.toLowerCase()))
      if (index === -1) continue

      pick(queue, index)
      pickedThisRound = true
    }

    if (!pickedThisRound) break
  }

  return picked
}

async function fetchPresentPage(limit: number, cursor?: string) {
  const page = v.parse(
    MerryChristmasGiftPageSchema,
    await $fetch(`${MERRY_CHRISTMAS_URL}/api/gifts`, {
      query: { kind: 'present', limit, cursor },
      timeout: 5000,
    }),
  )

  return page.items.flatMap(item => {
    const result = v.safeParse(MerryChristmasPresentSchema, item)
    return result.success ? [result.output] : []
  })
}

function getSenderKey(present: MerryChristmasPresent) {
  return present.anonymous ? '' : present.from.login.toLowerCase()
}

function toChristmasPresent(present: MerryChristmasPresent): ChristmasPresent {
  return {
    id: present.id,
    url: `${MERRY_CHRISTMAS_URL}/gift/${present.id}`,
    to: toParty(present.to),
    from: present.anonymous ? null : toParty(present.from),
    since: present.anonymous ? null : present.since,
    isNew: present.anonymous ? false : present.isNew,
  }
}

function toParty({ login, avatarUrl }: ChristmasPresentParty): ChristmasPresentParty {
  const avatar = new URL(avatarUrl)
  avatar.searchParams.set('s', String(AVATAR_SIZE))

  return { login, avatarUrl: avatar.href }
}

function createRandomGiftId() {
  return randomBytes(10).toString('hex')
}
