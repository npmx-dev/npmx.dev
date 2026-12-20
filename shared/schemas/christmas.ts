import * as v from 'valibot'

const GITHUB_LOGIN_RE = /^[a-z\d][a-z\d-]{0,38}$/i
const GIFT_ID_RE = /^[0-9a-f]{20}$/
const GITHUB_AVATAR_PREFIX = 'https://avatars.githubusercontent.com/'

const GiftPartySchema = v.object({
  login: v.pipe(v.string(), v.regex(GITHUB_LOGIN_RE)),
  avatarUrl: v.pipe(v.string(), v.startsWith(GITHUB_AVATAR_PREFIX)),
})

const GiftIdSchema = v.pipe(v.string(), v.regex(GIFT_ID_RE))

export const MerryChristmasPresentSchema = v.variant('anonymous', [
  v.object({
    id: GiftIdSchema,
    kind: v.literal('present'),
    anonymous: v.literal(true),
    to: GiftPartySchema,
  }),
  v.object({
    id: GiftIdSchema,
    kind: v.literal('present'),
    anonymous: v.literal(false),
    to: GiftPartySchema,
    from: GiftPartySchema,
    since: v.number(),
    isNew: v.boolean(),
  }),
])

export const MerryChristmasGiftPageSchema = v.object({
  items: v.array(v.unknown()),
  nextCursor: v.nullable(v.string()),
})

export type MerryChristmasPresent = v.InferOutput<typeof MerryChristmasPresentSchema>

export interface ChristmasPresent {
  from: ChristmasPresentParty | null
  id: string
  isNew: boolean
  since: number | null
  to: ChristmasPresentParty
  url: string
}

export interface ChristmasPresentParty {
  avatarUrl: string
  login: string
}
