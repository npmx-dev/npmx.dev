/** Facet info enriched with i18n labels */
export interface FacetInfoWithLabels extends Omit<FacetInfo, 'id'> {
  id: ComparisonFacet
  label: string
  description: string
  chartable: boolean
  chartable_scatter: boolean
  formatter?: (value: number) => string
}

/** Facet ids that links shared before the facets became forge-agnostic still carry. */
const LEGACY_FACET_IDS: Record<string, ComparisonFacet> = {
  githubStars: 'stars',
  githubForks: 'forks',
  githubIssues: 'issues',
}

// Get facets in a category (excluding coming soon)
function getFacetsInCategory(category: string): ComparisonFacet[] {
  return ALL_FACETS.filter(f => {
    const info = FACET_INFO[f]
    return info.category === category && !info.comingSoon
  })
}

/**
 * Composable for managing comparison facet selection with URL sync.
 *
 * @param queryParam - The URL query parameter name to use (default: 'facets')
 */
export function useFacetSelection(queryParam = 'facets') {
  const { t } = useI18n()
  const compactNumberFormatter = useCompactNumberFormatter()
  const bytesFormatter = useBytesFormatter()

  const facetLabels = computed(
    (): Record<
      ComparisonFacet,
      {
        label: string
        description: string
        chartable: boolean
        chartable_scatter: boolean
        formatter?: (value: number) => string
      }
    > => ({
      downloads: {
        label: t(`compare.facets.items.downloads.label`),
        description: t(`compare.facets.items.downloads.description`),
        chartable: true, // TODO: rename to chartable_bar
        chartable_scatter: true,
        formatter: v => compactNumberFormatter.value.format(v),
      },
      totalLikes: {
        label: t(`compare.facets.items.totalLikes.label`),
        description: t(`compare.facets.items.totalLikes.description`),
        chartable: true,
        chartable_scatter: true,
        formatter: v => compactNumberFormatter.value.format(v),
      },
      packageSize: {
        label: t(`compare.facets.items.packageSize.label`),
        description: t(`compare.facets.items.packageSize.description`),
        chartable: true,
        chartable_scatter: true,
        formatter: v => bytesFormatter.format(v),
      },
      installSize: {
        label: t(`compare.facets.items.installSize.label`),
        description: t(`compare.facets.items.installSize.description`),
        chartable: true,
        chartable_scatter: true,
        formatter: v => bytesFormatter.format(v),
      },
      moduleFormat: {
        label: t(`compare.facets.items.moduleFormat.label`),
        description: t(`compare.facets.items.moduleFormat.description`),
        chartable: false,
        chartable_scatter: false,
      },
      types: {
        label: t(`compare.facets.items.types.label`),
        description: t(`compare.facets.items.types.description`),
        chartable: false,
        chartable_scatter: false,
      },
      engines: {
        label: t(`compare.facets.items.engines.label`),
        description: t(`compare.facets.items.engines.description`),
        chartable: false,
        chartable_scatter: false,
      },
      vulnerabilities: {
        label: t(`compare.facets.items.vulnerabilities.label`),
        description: t(`compare.facets.items.vulnerabilities.description`),
        chartable: false,
        chartable_scatter: true,
        formatter: v => compactNumberFormatter.value.format(v),
      },
      supplyChainAlerts: {
        label: t(`compare.facets.items.supplyChainAlerts.label`),
        description: t(`compare.facets.items.supplyChainAlerts.description`),
        chartable: false,
        chartable_scatter: true,
        formatter: v => compactNumberFormatter.value.format(v),
      },
      lastUpdated: {
        label: t(`compare.facets.items.lastUpdated.label`),
        description: t(`compare.facets.items.lastUpdated.description`),
        chartable: false,
        chartable_scatter: true,
      },
      license: {
        label: t(`compare.facets.items.license.label`),
        description: t(`compare.facets.items.license.description`),
        chartable: false,
        chartable_scatter: false,
      },
      dependencies: {
        label: t(`compare.facets.items.dependencies.label`),
        description: t(`compare.facets.items.dependencies.description`),
        chartable: true,
        chartable_scatter: true,
        formatter: v => compactNumberFormatter.value.format(v),
      },
      totalDependencies: {
        label: t(`compare.facets.items.totalDependencies.label`),
        description: t(`compare.facets.items.totalDependencies.description`),
        chartable: true,
        chartable_scatter: true,
        formatter: v => compactNumberFormatter.value.format(v),
      },
      deprecated: {
        label: t(`compare.facets.items.deprecated.label`),
        description: t(`compare.facets.items.deprecated.description`),
        chartable: false,
        chartable_scatter: false,
      },
      stars: {
        label: t(`compare.facets.items.stars.label`),
        description: t(`compare.facets.items.stars.description`),
        chartable: true,
        chartable_scatter: true,
        formatter: v => compactNumberFormatter.value.format(v),
      },
      forks: {
        label: t(`compare.facets.items.forks.label`),
        description: t(`compare.facets.items.forks.description`),
        chartable: true,
        chartable_scatter: true,
        formatter: v => compactNumberFormatter.value.format(v),
      },
      issues: {
        label: t(`compare.facets.items.issues.label`),
        description: t(`compare.facets.items.issues.description`),
        chartable: true,
        chartable_scatter: true,
        formatter: v => compactNumberFormatter.value.format(v),
      },
      createdAt: {
        label: t(`compare.facets.items.createdAt.label`),
        description: t(`compare.facets.items.createdAt.description`),
        chartable: false,
        chartable_scatter: false,
      },
    }),
  )

  // Helper to build facet info with i18n labels
  function buildFacetInfo(facet: ComparisonFacet): FacetInfoWithLabels {
    return {
      id: facet,
      ...FACET_INFO[facet],
      label: facetLabels.value[facet].label,
      description: facetLabels.value[facet].description,
      chartable: facetLabels.value[facet].chartable,
      chartable_scatter: facetLabels.value[facet].chartable_scatter,
      formatter: facetLabels.value[facet].formatter ?? undefined,
    }
  }

  // Sync with URL query param (stable ref - doesn't change on other query changes)
  const facetsParam = useRouteQuery<string>(queryParam, '', { mode: 'replace' })

  // Parse facet IDs from URL or use defaults
  const selectedFacetIds = computed<ComparisonFacet[]>({
    get() {
      if (!facetsParam.value) {
        return DEFAULT_FACETS
      }

      // Parse comma-separated facets and filter valid, non-comingSoon ones
      const parsed = facetsParam.value
        .split(',')
        .map(facetId => {
          const id = facetId.trim()
          return LEGACY_FACET_IDS[id] ?? id
        })
        .filter(
          (f): f is ComparisonFacet =>
            ALL_FACETS.includes(f as ComparisonFacet) &&
            !FACET_INFO[f as ComparisonFacet].comingSoon,
        )

      return parsed.length > 0 ? [...new Set(parsed)] : DEFAULT_FACETS
    },
    set(facets) {
      if (facets.length === 0 || arraysEqual(facets, DEFAULT_FACETS)) {
        // Remove param if using defaults
        facetsParam.value = ''
      } else {
        facetsParam.value = facets.join(',')
      }
    },
  })

  // Selected facets with full info and i18n labels
  const selectedFacets = computed<FacetInfoWithLabels[]>(() =>
    selectedFacetIds.value.map(buildFacetInfo),
  )

  // Check if a facet is selected
  function isFacetSelected(facet: ComparisonFacet): boolean {
    return selectedFacetIds.value.includes(facet)
  }

  // Toggle a single facet
  function toggleFacet(facet: ComparisonFacet): void {
    const current = selectedFacetIds.value
    if (current.includes(facet)) {
      // Don't allow deselecting all facets
      if (current.length > 1) {
        selectedFacetIds.value = current.filter(f => f !== facet)
      }
    } else {
      selectedFacetIds.value = [...current, facet]
    }
  }

  // Select all facets in a category
  function selectCategory(category: string): void {
    const categoryFacets = getFacetsInCategory(category)
    const current = selectedFacetIds.value
    const newFacets = [...new Set([...current, ...categoryFacets])]
    selectedFacetIds.value = newFacets
  }

  // Deselect all facets in a category
  function deselectCategory(category: string): void {
    const categoryFacets = getFacetsInCategory(category)
    const remaining = selectedFacetIds.value.filter(f => !categoryFacets.includes(f))
    // Don't allow deselecting all facets
    if (remaining.length > 0) {
      selectedFacetIds.value = remaining
    }
  }

  // Select all facets globally
  function selectAll(): void {
    selectedFacetIds.value = DEFAULT_FACETS
  }

  // Deselect all facets globally (keeps first facet to ensure at least one)
  function deselectAll(): void {
    selectedFacetIds.value = [DEFAULT_FACETS[0] as ComparisonFacet]
  }

  // Check if all facets are selected
  const isAllSelected = computed(() => selectedFacetIds.value.length === DEFAULT_FACETS.length)

  // Check if only one facet is selected (minimum)
  const isNoneSelected = computed(() => selectedFacetIds.value.length === 1)

  const facetCategories = {
    performance: t(`compare.facets.categories.performance`),
    health: t(`compare.facets.categories.health`),
    compatibility: t(`compare.facets.categories.compatibility`),
    security: t(`compare.facets.categories.security`),
  }

  // Get translated category name
  function getCategoryLabel(category: FacetInfo['category']): string {
    return facetCategories[category]
  }

  // All facets with their info and i18n labels, grouped by category
  const facetsByCategory = computed(() => {
    const result: Record<string, FacetInfoWithLabels[]> = {}
    for (const category of CATEGORY_ORDER) {
      result[category] = FACETS_BY_CATEGORY[category].map(buildFacetInfo)
    }
    return result
  })

  return {
    selectedFacets,
    isFacetSelected,
    toggleFacet,
    selectCategory,
    deselectCategory,
    selectAll,
    deselectAll,
    isAllSelected,
    isNoneSelected,
    allFacets: ALL_FACETS,
    facetLabels,
    // Facet info with i18n
    getCategoryLabel,
    facetsByCategory,
    categoryOrder: CATEGORY_ORDER,
  }
}

// Helper to compare arrays
function arraysEqual<T>(a: T[], b: T[]): boolean {
  if (a.length !== b.length) return false
  const sortedA = [...a].sort()
  const sortedB = [...b].sort()
  return sortedA.every((val, i) => val === sortedB[i])
}
