import type { OwnCollection } from '#shared/types/social'
import { fetchOwnCollections } from '~/utils/atproto/collections'

/** The signed-in user's collections. Keyed to their DID, so another account never sees them. */
export function useOwnCollections() {
  const { user } = useAtproto()
  const state = useState<{ did: string; items: OwnCollection[] } | null>(
    'own-collections',
    () => null,
  )
  const status = useState<'idle' | 'pending' | 'error'>('own-collections:status', () => 'idle')

  const collections = computed(() =>
    state.value && state.value.did === user.value?.did ? state.value.items : null,
  )

  // Only the latest request counts: an older one may resolve last, with older data
  const latestRequest = useState('own-collections:request', () => 0)

  async function load({ force = false } = {}) {
    const did = user.value?.did
    if (!did || (!force && (collections.value || status.value === 'pending'))) return
    const request = ++latestRequest.value
    status.value = 'pending'
    try {
      const items = await fetchOwnCollections()
      if (request !== latestRequest.value) return
      if (user.value?.did === did) state.value = { did, items }
      status.value = 'idle'
    } catch {
      if (request === latestRequest.value) status.value = 'error'
    }
  }

  return { collections, status, load }
}
