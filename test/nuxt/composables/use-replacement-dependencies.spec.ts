import type { ModuleReplacement } from 'module-replacements'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { describe, expect, it, vi } from 'vite-plus/test'
import { replacementsBaseURL } from '#module-replacements'
import { normalizeDependencies } from '~/utils/npm/package-dependency-sections'

const SIMPLE_REPLACEMENT: ModuleReplacement = {
  id: 'snippet::is-even',
  type: 'simple',
  description: 'You can use the modulo operator to check if a number is even.',
  example: '(n % 2) === 0',
}

async function mountWithDeps(deps: Record<string, string> | undefined) {
  const captured = ref<Record<string, ModuleReplacement>>({})

  const WrapperComponent = defineComponent({
    setup() {
      const { data } = useReplacementDependencies(() => normalizeDependencies(deps))

      watchEffect(() => {
        captured.value = { ...data.value }
      })

      return () => h('div')
    },
  })

  await mountSuspended(WrapperComponent)

  return captured
}

describe('useReplacementDependencies', () => {
  it('returns replacements for dependencies that have them', async () => {
    registerEndpoint(`${replacementsBaseURL}/is-even.json`, () => ({
      replacement: SIMPLE_REPLACEMENT,
    }))
    registerEndpoint(`${replacementsBaseURL}/picoquery.json`, () => null)

    const replacements = await mountWithDeps({
      'is-even': '^1.0.0',
      'picoquery': '^1.0.0',
    })

    await vi.waitFor(() => {
      expect(replacements.value['is-even']).toBeDefined()
    })

    expect(replacements.value['is-even']?.type).toBe('simple')
    expect(replacements.value['picoquery']).toBeUndefined()
  })

  it('returns empty object for undefined dependencies', async () => {
    const replacements = await mountWithDeps(undefined)
    await vi.waitFor(() => {
      expect(replacements.value).toEqual({})
    })
  })

  it('returns empty object for empty dependencies', async () => {
    const replacements = await mountWithDeps({})
    await vi.waitFor(() => {
      expect(replacements.value).toEqual({})
    })
  })
})
