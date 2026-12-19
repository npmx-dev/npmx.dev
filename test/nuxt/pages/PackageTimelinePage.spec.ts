import { getQuery } from 'h3'
import { expect, it, vi } from 'vite-plus/test'
import { mockNuxtImport, mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import TimelinePage from '~/pages/package-timeline/[[org]]/[packageName].vue'
import PackageTimelineChart from '~/components/Package/TimelineChart.vue'

mockNuxtImport('usePackage', () => () => ({ data: ref(null) }))

it('reports the first install script added and the last removed across timeline pages', async () => {
  const release = { time: '2026-01-01T00:00:00Z', tags: [] }
  const versions = [
    { ...release, version: '1.0.4' },
    { ...release, version: '1.0.3' },
    { ...release, version: '1.0.2', hasInstallScripts: true },
    { ...release, version: '1.0.1', hasInstallScripts: true },
    { ...release, version: '1.0.0' },
  ]

  registerEndpoint('/api/registry/timeline/test-package', event => {
    const offset = Number(getQuery(event).offset ?? 0)
    return { versions: versions.slice(offset, offset + 4), total: versions.length, offset }
  })
  registerEndpoint('/api/registry/timeline/sizes/test-package', () => ({ sizes: [] }))

  const page = await mountSuspended(TimelinePage, {
    route: '/package-timeline/test-package/v/1.0.4',
    shallow: true,
  })
  const chart = page.getComponent(PackageTimelineChart)
  const events = () => chart.props('versionSubEvents')

  expect(page.text()).toContain('Install scripts removed')
  expect(page.text()).not.toContain('Install scripts added')
  expect(events().size).toBe(1)
  expect(events().get('1.0.3')).toMatchObject([{ key: 'installScript', state: 'success' }])

  await page.get('button').trigger('click')
  await vi.waitFor(() => expect(page.text()).toContain('Install scripts added'))
  expect(events().size).toBe(2)
  expect(events().get('1.0.1')).toMatchObject([{ key: 'installScript', state: 'warn' }])
  page.unmount()
})
