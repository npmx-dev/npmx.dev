import { compare, compareMain, isPrerelease, isStable } from 'verkit'

export interface InstallSizeDiff {
  direction: 'increase' | 'decrease'
  comparisonVersion: string
  sizeRatio: number
  sizeIncrease: number
  currentSize: number
  previousSize: number
  depDiff: number
  currentDeps: number
  previousDeps: number
  sizeThresholdExceeded: boolean
  depThresholdExceeded: boolean
}

const SIZE_INCREASE_THRESHOLD = 0.25
const DEP_INCREASE_THRESHOLD = 5
const SIZE_DECREASE_THRESHOLD = 0.2
const DEP_DECREASE_THRESHOLD = 3

function getComparisonVersion(pkg: SlimPackument, resolvedVersion: string): string | null {
  const stableVersions = Object.keys(pkg.time)
    .filter(v => isStable(v))
    .sort(compare)

  if (isPrerelease(resolvedVersion)) {
    const priorSameLinePrerelease = Object.keys(pkg.time)
      .filter(
        v =>
          isPrerelease(v) &&
          compareMain(v, resolvedVersion) === 0 &&
          compare(v, resolvedVersion) < 0,
      )
      .sort(compare)
      .at(-1)
    if (priorSameLinePrerelease) return priorSameLinePrerelease

    // Fall back to the highest stable version before this prerelease in semver order
    return stableVersions.findLast(v => compare(v, resolvedVersion) < 0) ?? null
  }

  const currentIdx = stableVersions.indexOf(resolvedVersion)
  // Don't compare the second version against the first as the first
  // has no baseline so a large size difference is expected
  if (currentIdx <= 1) return null

  return stableVersions[currentIdx - 1]!
}

export function useInstallSizeDiff(
  packageName: MaybeRefOrGetter<string>,
  resolvedVersion: MaybeRefOrGetter<string | null | undefined>,
  pkg: MaybeRefOrGetter<SlimPackument | null | undefined>,
  currentInstallSize: MaybeRefOrGetter<InstallSizeResult | null | undefined>,
) {
  const comparisonVersion = computed<string | null>(() => {
    const pkgVal = toValue(pkg)
    const version = toValue(resolvedVersion)
    if (!pkgVal || !version) return null
    return getComparisonVersion(pkgVal, version)
  })

  function frozenSizeUrl(version: string): string {
    return `/api/registry/install-size/${toValue(packageName)}/v/${version}?frozen-history=true`
  }

  // `latest` resolves the same either way, so its size can be reused as-is
  // rather than fetched a second time.
  const currentIsLatest = computed(() => {
    const version = toValue(resolvedVersion)
    return !!version && toValue(pkg)?.['dist-tags']?.latest === version
  })

  const {
    data: comparisonInstallSize,
    status: comparisonStatus,
    execute: fetchComparisonSize,
  } = useLazyFetch<InstallSizeResult | null>(() => frozenSizeUrl(comparisonVersion.value ?? ''), {
    server: false,
    immediate: false,
    watch: false,
    default: () => null,
  })

  const { data: frozenCurrentInstallSize, execute: fetchFrozenCurrentSize } =
    useLazyFetch<InstallSizeResult | null>(() => frozenSizeUrl(toValue(resolvedVersion) ?? ''), {
      server: false,
      immediate: false,
      watch: false,
      default: () => null,
    })

  if (import.meta.client) {
    watch(
      [comparisonVersion, () => toValue(packageName)],
      ([v]) => {
        if (v) fetchComparisonSize()
      },
      { immediate: true },
    )

    // Watch the current version too: two prereleases can share a comparison
    // version, and the size of the previous one would be discarded by `diff`.
    watch(
      [
        comparisonVersion,
        () => toValue(resolvedVersion),
        () => toValue(packageName),
        currentIsLatest,
      ],
      ([v, , , isLatest]) => {
        if (v && !isLatest) fetchFrozenCurrentSize()
      },
      { immediate: true },
    )
  }

  const diff = computed<InstallSizeDiff | null>(() => {
    const current = currentIsLatest.value
      ? toValue(currentInstallSize)
      : frozenCurrentInstallSize.value
    const previous = comparisonInstallSize.value
    const cv = comparisonVersion.value

    if (!current || !previous || !cv) return null
    const name = toValue(packageName)
    const version = toValue(resolvedVersion)
    if (previous.version !== cv || previous.package !== name) return null
    if (current.version !== version || current.package !== name) return null

    const sizeRatio =
      previous.totalSize > 0 ? (current.totalSize - previous.totalSize) / previous.totalSize : 0
    const depDiff = current.dependencyCount - previous.dependencyCount

    const increaseSize = sizeRatio > SIZE_INCREASE_THRESHOLD
    const increaseDeps = depDiff > DEP_INCREASE_THRESHOLD
    const decreaseSize = sizeRatio < -SIZE_DECREASE_THRESHOLD
    const decreaseDeps = depDiff < -DEP_DECREASE_THRESHOLD

    const isIncrease = increaseSize || increaseDeps
    const isDecrease =
      !isIncrease && sizeRatio <= 0 && depDiff <= 0 && (decreaseSize || decreaseDeps)

    if (!isIncrease && !isDecrease) return null

    const direction: 'increase' | 'decrease' = isIncrease ? 'increase' : 'decrease'
    const sizeThresholdExceeded = isIncrease ? increaseSize : decreaseSize
    const depThresholdExceeded = isIncrease ? increaseDeps : decreaseDeps

    return {
      direction,
      comparisonVersion: cv,
      sizeRatio,
      sizeIncrease: current.totalSize - previous.totalSize,
      currentSize: current.totalSize,
      previousSize: previous.totalSize,
      depDiff,
      currentDeps: current.dependencyCount,
      previousDeps: previous.dependencyCount,
      sizeThresholdExceeded,
      depThresholdExceeded,
    }
  })

  return { diff, comparisonVersion, comparisonStatus }
}
