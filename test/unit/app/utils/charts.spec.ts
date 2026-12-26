import type {
  AltCopyArgs,
  VueUiHorizontalBarDatapoint,
  VueUiStackbarFormattedDatasetItem,
} from 'vue-data-ui'
import { describe, expect, it, vi } from 'vite-plus/test'
import {
  sum,
  chunkIntoWeeks,
  buildWeeklyEvolutionFromDaily,
  clamp,
  quantile,
  winsorize,
  computeLineChartAnalysis,
  createAltTextForTrendLineChart,
  copyAltTextForTrendLineChart,
  createAltTextForVersionsBarChart,
  copyAltTextForVersionsBarChart,
  createAltTextForTimelineChart,
  copyAltTextForTimelineChart,
  createAltTextForTimelineStackbar,
  copyAltTextForTimelineStackbar,
  createAltTextFromDownloadsHeatmap,
  copyAltTextFromDownloadsHeatmap,
  sanitise,
  insertLineBreaks,
  applyEllipsis,
  type TrendLineConfig,
  type TrendLineDataset,
  type VersionsBarConfig,
  type TimelineChartConfig,
  type TimelineStackbarConfig,
  type DownloadsHeatmapAltConfig,
  type EnrichedTimelineSizeCacheEntry,
} from '~/utils/charts'

type TranslateCall = { key: string | number; named?: Record<string, unknown>; plural?: unknown }

function createTranslateMock() {
  const calls: TranslateCall[] = []

  const translate = ((key: string | number, named?: Record<string, unknown>, plural?: unknown) => {
    calls.push({ key, named, plural })
    return typeof key === 'string' ? `t:${key}` : `t:${String(key)}`
  }) as TrendLineConfig['$t']

  return { translate, calls }
}

function createTimelineConfig(overrides: Partial<TimelineChartConfig> = {}): TimelineChartConfig {
  const { translate } = createTranslateMock()
  const config: TimelineChartConfig = {
    numberFormatter: (value: number) => `nf${value}`,
    packageName: 'nuxt',
    metric: 'totalSize',
    copy: vi.fn(async () => undefined),
    $t: translate,
  } as unknown as TimelineChartConfig

  return { ...config, ...overrides }
}

function createTimelineStackbarConfig(
  overrides: Partial<TimelineStackbarConfig> = {},
): TimelineStackbarConfig {
  const { translate } = createTranslateMock()
  const config: TimelineStackbarConfig = {
    numberFormatter: (value: number) => `nf${value}`,
    packageName: 'nuxt',
    versions: ['4.0.0', '4.0.1', '4.1.0'],
    copy: vi.fn(async () => undefined),
    $t: translate,
  } as unknown as TimelineStackbarConfig

  return { ...config, ...overrides }
}

function createTrendLineConfig(overrides: Partial<TrendLineConfig> = {}): TrendLineConfig {
  const { translate } = createTranslateMock()

  const trendLineConfig: TrendLineConfig = {
    formattedDates: [
      { text: '2026-03-01', absoluteIndex: 0 },
      { text: '2026-03-10', absoluteIndex: 9 },
    ],
    hasEstimation: false,
    formattedDatasetValues: [['1', '2']],
    granularity: 'weekly',
    copy: vi.fn(async () => undefined),
    $t: translate,
    numberFormatter: (value: number) => `nf:${value}`,
  } as unknown as TrendLineConfig

  return { ...trendLineConfig, ...overrides }
}

function createDatasetWithSingleLine(values: Array<number | null>): TrendLineDataset {
  return {
    lines: [
      {
        name: 'nuxt',
        series: values,
      } as any,
    ],
  }
}

function createDatasetWithTwoLines(
  firstValues: Array<number | null>,
  secondValues: Array<number | null>,
): TrendLineDataset {
  return {
    lines: [
      { name: 'nuxt', series: firstValues } as any,
      { name: 'svelte', series: secondValues } as any,
    ],
  }
}

function createConfig(overrides: Partial<TrendLineConfig> = {}): TrendLineConfig {
  const config: TrendLineConfig = {
    theme: 'dark',
    chart: {},
    formattedDates: [],
    hasEstimation: false,
    formattedDatasetValues: [],
    granularity: 'weekly',
    copy: vi.fn(async () => undefined),
    $t: ((key: string | number) => String(key)) as any,
    numberFormatter: (value: number) => String(value),
  } as unknown as TrendLineConfig

  return { ...config, ...overrides }
}

function createDataset(): TrendLineDataset {
  return {
    lines: [{ name: 'nuxt', series: [1, 2, 3] } as any],
  }
}

function createVersionsBarConfigForTests(
  overrides: Partial<VersionsBarConfig> = {},
): VersionsBarConfig {
  const { translate } = createTranslateMock()

  const base: VersionsBarConfig = {
    copy: vi.fn(async () => undefined),
    $t: translate as any,
    numberFormatter: (value: number) => `nf:${value}`,
    dateRangeLabel: 'RANGE',
    semverGroupingMode: 'major',
    packageName: 'nuxt',
  } as unknown as VersionsBarConfig

  return { ...base, ...overrides }
}

function createVersionsBarDatasetForTests(
  values: Array<number | null | undefined>,
  names: string[] = values.map((_, index) => `v${index + 1}`),
): VueUiHorizontalBarDatapoint[] {
  return values.map(
    (value, index) =>
      ({
        index,
        name: names[index] ?? `v${index + 1}`,
        value,
      }) as unknown as VueUiHorizontalBarDatapoint,
  )
}

describe('sum', () => {
  it('returns 0 for an empty array', () => {
    expect(sum([])).toBe(0)
  })

  it('returns the same number for a single-element array', () => {
    expect(sum([42])).toBe(42)
  })

  it('sums positive numbers correctly', () => {
    expect(sum([1, 2, 3, 4, 5])).toBe(15)
  })

  it('sums negative numbers correctly', () => {
    expect(sum([-1, -2, -3])).toBe(-6)
  })

  it('sums mixed positive and negative numbers correctly', () => {
    expect(sum([10, -5, 3, -2])).toBe(6)
  })

  it('returns 0 when all values are 0', () => {
    expect(sum([0, 0, 0])).toBe(0)
  })

  it('handles decimal numbers correctly', () => {
    expect(sum([1.5, 2.5, 3])).toBeCloseTo(7, 10)
  })
})

describe('chunkIntoWeeks', () => {
  it('returns an empty array when input is empty', () => {
    expect(chunkIntoWeeks([])).toEqual([])
  })

  it('returns one full week when length equals default weekSize (7)', () => {
    const input = [1, 2, 3, 4, 5, 6, 7]
    expect(chunkIntoWeeks(input)).toEqual([[1, 2, 3, 4, 5, 6, 7]])
  })

  it('splits into multiple full weeks', () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]
    expect(chunkIntoWeeks(input)).toEqual([
      [1, 2, 3, 4, 5, 6, 7],
      [8, 9, 10, 11, 12, 13, 14],
    ])
  })

  it('creates a final partial week if remaining items are less than weekSize', () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8, 9]
    expect(chunkIntoWeeks(input)).toEqual([
      [1, 2, 3, 4, 5, 6, 7],
      [8, 9],
    ])
  })

  it('works with custom weekSize', () => {
    const input = [1, 2, 3, 4, 5]
    expect(chunkIntoWeeks(input, 2)).toEqual([[1, 2], [3, 4], [5]])
  })

  it('handles weekSize larger than array length', () => {
    const input = [1, 2, 3]
    expect(chunkIntoWeeks(input, 10)).toEqual([[1, 2, 3]])
  })

  it('works with generic types (strings)', () => {
    const input = ['a', 'b', 'c', 'd']
    expect(chunkIntoWeeks(input, 3)).toEqual([['a', 'b', 'c'], ['d']])
  })

  it('works with objects', () => {
    const input = [{ id: 1 }, { id: 2 }, { id: 3 }]
    expect(chunkIntoWeeks(input, 2)).toEqual([[{ id: 1 }, { id: 2 }], [{ id: 3 }]])
  })
})

describe('buildWeeklyEvolutionFromDaily', () => {
  it('returns empty array when daily input is empty', () => {
    expect(buildWeeklyEvolutionFromDaily([])).toEqual([])
  })

  it('builds one full week correctly', () => {
    const daily = [
      { day: '2048-01-01', downloads: 10 },
      { day: '2048-01-02', downloads: 20 },
      { day: '2048-01-03', downloads: 30 },
      { day: '2048-01-04', downloads: 40 },
      { day: '2048-01-05', downloads: 50 },
      { day: '2048-01-06', downloads: 60 },
      { day: '2048-01-07', downloads: 70 },
    ]

    const result = buildWeeklyEvolutionFromDaily(daily)

    expect(result).toEqual([
      {
        weekStart: '2048-01-01',
        weekEnd: '2048-01-07',
        downloads: 280,
      },
    ])
  })

  it('builds multiple full weeks correctly', () => {
    const daily = Array.from({ length: 14 }, (_, i) => ({
      day: `2048-01-${String(i + 1).padStart(2, '0')}`,
      downloads: 10,
    }))

    const result = buildWeeklyEvolutionFromDaily(daily)

    expect(result).toEqual([
      {
        weekStart: '2048-01-01',
        weekEnd: '2048-01-07',
        downloads: 70,
      },
      {
        weekStart: '2048-01-08',
        weekEnd: '2048-01-14',
        downloads: 70,
      },
    ])
  })

  it('creates a final partial week when less than 7 days remain', () => {
    const daily = [
      { day: '2048-01-01', downloads: 10 },
      { day: '2048-01-02', downloads: 10 },
      { day: '2048-01-03', downloads: 10 },
      { day: '2048-01-04', downloads: 10 },
      { day: '2048-01-05', downloads: 10 },
      { day: '2048-01-06', downloads: 10 },
      { day: '2048-01-07', downloads: 10 },
      { day: '2048-01-08', downloads: 5 },
      { day: '2048-01-09', downloads: 5 },
    ]

    const result = buildWeeklyEvolutionFromDaily(daily)

    expect(result).toEqual([
      {
        weekStart: '2048-01-01',
        weekEnd: '2048-01-07',
        downloads: 70,
      },
      {
        weekStart: '2048-01-08',
        weekEnd: '2048-01-09',
        downloads: 10,
      },
    ])
  })

  it('handles zero downloads correctly', () => {
    const daily = [
      { day: '2048-01-01', downloads: 0 },
      { day: '2048-01-02', downloads: 0 },
      { day: '2048-01-03', downloads: 0 },
    ]

    const result = buildWeeklyEvolutionFromDaily(daily)

    expect(result).toEqual([
      {
        weekStart: '2048-01-01',
        weekEnd: '2048-01-03',
        downloads: 0,
      },
    ])
  })

  it('handles mixed download values correctly', () => {
    const daily = [
      { day: '2048-01-01', downloads: 5 },
      { day: '2048-01-02', downloads: 15 },
      { day: '2048-01-03', downloads: 20 },
    ]

    const result = buildWeeklyEvolutionFromDaily(daily)

    expect(result).toEqual([
      {
        weekStart: '2048-01-01',
        weekEnd: '2048-01-03',
        downloads: 40,
      },
    ])
  })
})

describe('clamp', () => {
  it('returns the value when it is within bounds', () => {
    expect(clamp(5, 0, 10)).toBe(5)
  })

  it('returns minValue when value is below the minimum', () => {
    expect(clamp(-5, 0, 10)).toBe(0)
  })

  it('returns maxValue when value is above the maximum', () => {
    expect(clamp(15, 0, 10)).toBe(10)
  })

  it('returns minValue when value equals minValue', () => {
    expect(clamp(0, 0, 10)).toBe(0)
  })

  it('returns maxValue when value equals maxValue', () => {
    expect(clamp(10, 0, 10)).toBe(10)
  })

  it('works with negative bounds', () => {
    expect(clamp(-15, -10, -5)).toBe(-10)
    expect(clamp(-7, -10, -5)).toBe(-7)
    expect(clamp(-1, -10, -5)).toBe(-5)
  })

  it('works with decimal values', () => {
    expect(clamp(1.5, 0.5, 2.5)).toBe(1.5)
    expect(clamp(0.1, 0.5, 2.5)).toBe(0.5)
    expect(clamp(3.7, 0.5, 2.5)).toBe(2.5)
  })
})

describe('quantile', () => {
  it('returns 0 for an empty array', () => {
    expect(quantile([], 0.5)).toBe(0)
  })

  it('returns the first value when quantileValue <= 0', () => {
    expect(quantile([10, 20, 30], 0)).toBe(10)
    expect(quantile([10, 20, 30], -1)).toBe(10)
  })

  it('returns the last value when quantileValue >= 1', () => {
    expect(quantile([10, 20, 30], 1)).toBe(30)
    expect(quantile([10, 20, 30], 2)).toBe(30)
  })

  it('returns the median for an odd-length array (q = 0.5)', () => {
    expect(quantile([10, 20, 30], 0.5)).toBe(20)
  })

  it('returns interpolated value for even-length array (q = 0.5)', () => {
    expect(quantile([10, 20, 30, 40], 0.5)).toBe(25)
  })

  it('computes lower quartile correctly (q = 0.25)', () => {
    expect(quantile([0, 10, 20, 30], 0.25)).toBe(7.5)
  })

  it('computes upper quartile correctly (q = 0.75)', () => {
    expect(quantile([0, 10, 20, 30], 0.75)).toBe(22.5)
  })

  it('returns exact value when position is integer (no interpolation)', () => {
    expect(quantile([0, 10, 20, 30], 1 / 3)).toBe(10)
  })

  it('works with negative numbers', () => {
    expect(quantile([-30, -20, -10, 0], 0.5)).toBe(-15)
  })

  it('handles single-element arrays', () => {
    expect(quantile([42], 0)).toBe(42)
    expect(quantile([42], 0.5)).toBe(42)
    expect(quantile([42], 1)).toBe(42)
  })
})

describe('winsorize', () => {
  it('clamps low and high outliers to the computed percentile bounds (keeps original order)', () => {
    const input = [1, 2, 3, 4, 100]
    const result = winsorize(input, 0.2, 0.8)

    expect(result).toHaveLength(5)
    expect(result[0]).toBeCloseTo(1.8, 12)
    expect(result[1]).toBeCloseTo(2, 12)
    expect(result[2]).toBeCloseTo(3, 12)
    expect(result[3]).toBeCloseTo(4, 12)
    expect(result[4]).toBeCloseTo(23.2, 12)
  })

  it('keeps duplicates and clamps consistently', () => {
    const input = [0, 0, 0, 0, 10]
    const result = winsorize(input, 0.2, 0.8)

    expect(result).toHaveLength(5)
    expect(result[0]).toBeCloseTo(0, 12)
    expect(result[1]).toBeCloseTo(0, 12)
    expect(result[2]).toBeCloseTo(0, 12)
    expect(result[3]).toBeCloseTo(0, 12)
    expect(result[4]).toBeCloseTo(2, 12)
  })

  it('works with negative values', () => {
    const input = [-100, -10, 0, 10, 100]
    const result = winsorize(input, 0.2, 0.8)

    expect(result).toHaveLength(5)
    expect(result[0]).toBeCloseTo(-28, 12)
    expect(result[1]).toBeCloseTo(-10, 12)
    expect(result[2]).toBeCloseTo(0, 12)
    expect(result[3]).toBeCloseTo(10, 12)
    expect(result[4]).toBeCloseTo(28, 12)
  })
})

const computeBaseTrend = (rSquared: number | null) => {
  if (rSquared === null) return 'undefined' as const
  if (rSquared > 0.75) return 'strong' as const
  if (rSquared > 0.4) return 'weak' as const
  return 'none' as const
}

const buildSeries = (base: number, step: number, noiseAmplitude: number) => {
  const values: number[] = []
  for (let i = 0; i < 19; i += 1) {
    const noise =
      i % 4 === 0
        ? noiseAmplitude
        : i % 4 === 1
          ? -noiseAmplitude
          : i % 4 === 2
            ? Math.floor(noiseAmplitude / 2)
            : -Math.floor(noiseAmplitude / 2)
    values.push(base + i * step + noise)
  }
  return values
}

describe('computeLineChartAnalysis', () => {
  it('returns undefined interpretations for empty array', () => {
    const result = computeLineChartAnalysis([])
    expect(result.mean).toBe(0)
    expect(result.standardDeviation).toBe(0)
    expect(result.coefficientOfVariation).toBeNull()
    expect(result.slope).toBe(0)
    expect(result.rSquared).toBeNull()
    expect(result.interpretation.volatility).toBe('undefined')
    expect(result.interpretation.trend).toBe('undefined')
  })

  it('ignores null values and behaves like empty when all values are null', () => {
    const result = computeLineChartAnalysis([null, null, null])
    expect(result.mean).toBe(0)
    expect(result.standardDeviation).toBe(0)
    expect(result.coefficientOfVariation).toBeNull()
    expect(result.slope).toBe(0)
    expect(result.rSquared).toBeNull()
    expect(result.interpretation.volatility).toBe('undefined')
    expect(result.interpretation.trend).toBe('undefined')
  })

  it('handles a single number', () => {
    const result = computeLineChartAnalysis([42])
    expect(result.mean).toBe(42)
    expect(result.standardDeviation).toBe(0)
    expect(result.coefficientOfVariation).toBeNull()
    expect(result.slope).toBe(0)
    expect(result.rSquared).toBeNull()
    expect(result.interpretation.volatility).toBe('very_stable')
    expect(result.interpretation.trend).toBe('none')
  })

  it('handles a single number among nulls (keeps original index for regression)', () => {
    const result = computeLineChartAnalysis([null, 42, null])
    expect(result.mean).toBe(42)
    expect(result.standardDeviation).toBe(0)
    expect(result.coefficientOfVariation).toBeNull()
    expect(result.slope).toBe(0)
    expect(result.rSquared).toBeNull()
    expect(result.interpretation.volatility).toBe('very_stable')
    expect(result.interpretation.trend).toBe('none')
  })

  it('handles all zeros (mean 0 => CV null, sd 0, rSquared null)', () => {
    const result = computeLineChartAnalysis([0, 0, 0, 0])
    expect(result.mean).toBe(0)
    expect(result.standardDeviation).toBe(0)
    expect(result.coefficientOfVariation).toBeNull()
    expect(result.slope).toBe(0)
    expect(result.rSquared).toBeNull()
    expect(result.interpretation.volatility).toBe('undefined')
    expect(result.interpretation.trend).toBe('none')
  })

  it('handles two values where the first value is 0', () => {
    const result = computeLineChartAnalysis([0, 10])

    expect(result.mean).toBe(5)
    expect(result.standardDeviation).toBe(5)
    expect(result.coefficientOfVariation).not.toBeNull()
    expect(result.coefficientOfVariation as number).toBeCloseTo(1, 10)

    expect(result.slope).toBeGreaterThan(0)
    expect(result.rSquared).not.toBeNull()
    expect(result.rSquared as number).toBeGreaterThanOrEqual(0)
    expect(result.rSquared as number).toBeLessThanOrEqual(1)

    expect(result.interpretation.volatility).toBe('volatile')
  })

  it('handles two values where the second value is 0', () => {
    const result = computeLineChartAnalysis([10, 0])

    expect(result.mean).toBe(5)
    expect(result.standardDeviation).toBe(5)
    expect(result.coefficientOfVariation).not.toBeNull()
    expect(result.coefficientOfVariation as number).toBeCloseTo(1, 10)

    expect(result.slope).toBeLessThan(0)
    expect(result.rSquared).not.toBeNull()
    expect(result.rSquared as number).toBeGreaterThanOrEqual(0)
    expect(result.rSquared as number).toBeLessThanOrEqual(1)

    expect(result.interpretation.volatility).toBe('volatile')
  })

  it('produces low CV and strong trend for a near-stable upward sequence', () => {
    const result = computeLineChartAnalysis([9800, 9900, 10000, 10100, 10200])
    expect(result.mean).toBeCloseTo(10000, 10)
    expect(result.coefficientOfVariation).not.toBeNull()
    expect(result.coefficientOfVariation as number).toBeLessThan(0.05)
    expect(result.interpretation.volatility).toBe('very_stable')

    expect(result.slope).toBeGreaterThan(0)
    expect(result.rSquared).not.toBeNull()
    expect(result.rSquared as number).toBeGreaterThan(0.99)
    expect(result.interpretation.trend).toBe('strong')
  })

  it('computes slope and rSquared correctly for perfect linear growth', () => {
    const result = computeLineChartAnalysis([10, 20, 30, 40])
    expect(result.mean).toBe(25)
    expect(result.standardDeviation).toBeGreaterThan(0)
    expect(result.slope).toBeCloseTo(10, 10)
    expect(result.rSquared).not.toBeNull()
    expect(result.rSquared as number).toBeCloseTo(1, 10)
    expect(result.interpretation.trend).toBe('strong')
  })

  it('computes slope and rSquared correctly for perfect linear decline', () => {
    const result = computeLineChartAnalysis([40, 30, 20, 10])
    expect(result.mean).toBe(25)
    expect(result.slope).toBeCloseTo(-10, 10)
    expect(result.rSquared).not.toBeNull()
    expect(result.rSquared as number).toBeCloseTo(1, 10)
    expect(result.interpretation.trend).toBe('strong')
  })

  it('returns rSquared null when variance is zero, even if multiple points exist', () => {
    const result = computeLineChartAnalysis([5, 5, 5])
    expect(result.mean).toBe(5)
    expect(result.standardDeviation).toBe(0)
    expect(result.rSquared).toBeNull()
    expect(result.interpretation.trend).toBe('none')
  })

  it('handles nulls within a perfect linear trend using original indexes', () => {
    const result = computeLineChartAnalysis([10, null, 30, null, 50])
    expect(result.mean).toBeCloseTo(30, 10)
    expect(result.slope).toBeCloseTo(10, 10)
    expect(result.rSquared).not.toBeNull()
    expect(result.rSquared as number).toBeCloseTo(1, 10)
    expect(result.interpretation.trend).toBe('strong')
  })

  it('classifies volatility thresholds correctly', () => {
    const veryStable = computeLineChartAnalysis([100, 101, 99, 100, 100])
    expect(veryStable.coefficientOfVariation).not.toBeNull()
    expect(veryStable.interpretation.volatility).toBe('very_stable')

    const moderate = computeLineChartAnalysis([100, 120, 80, 110, 90])
    expect(moderate.coefficientOfVariation).not.toBeNull()
    const moderateValue = moderate.coefficientOfVariation as number
    expect(moderateValue).toBeGreaterThanOrEqual(0.1)
    expect(moderateValue).toBeLessThan(0.25)
    expect(moderate.interpretation.volatility).toBe('moderate')

    const volatile = computeLineChartAnalysis([100, 200, 0, 250, 50])
    expect(volatile.coefficientOfVariation).not.toBeNull()
    expect(volatile.interpretation.volatility).toBe('volatile')
  })

  it('stays weak when base trend is weak and relativeSlope < 0.06 (no upgrade)', () => {
    let found: number[] | null = null

    // High base & moderate step generate low relativeSlope, add noise to keep rSquared in the [0.4, 0.75] range
    for (const base of [10_000, 20_000, 50_000]) {
      for (const step of [50, 100, 150, 200, 250]) {
        for (const noiseAmplitude of [200, 300, 400, 500, 700, 900, 1200]) {
          const series = buildSeries(base, step, noiseAmplitude)
          const result = computeLineChartAnalysis(series)

          const baseTrend = computeBaseTrend(result.rSquared)
          if (baseTrend !== 'weak') continue

          const mean = series.reduce((a, b) => a + b, 0) / series.length
          const relativeSlope = mean === 0 ? 0 : Math.abs(result.slope) / mean
          if (relativeSlope >= 0.06) continue

          if (result.interpretation.trend === 'weak') {
            found = series
            break
          }
        }
        if (found) break
      }
      if (found) break
    }

    expect(found).not.toBeNull()

    const result = computeLineChartAnalysis(found as number[])
    expect(result.rSquared).not.toBeNull()
    const r2 = result.rSquared as number
    expect(r2).toBeGreaterThan(0.4)
    expect(r2).toBeLessThanOrEqual(0.75)
    expect(result.interpretation.trend).toBe('weak')
  })

  it('upgrades weak to strong when base trend is weak and relativeSlope >= 0.06', () => {
    let found: number[] | null = null

    // Lower base & larger step generate higher relativeSlope, add noise to keep rSquared in the [0.4, 0.75] range
    for (const base of [50, 100, 200, 300, 500]) {
      for (const step of [10, 12, 15, 18, 20, 25, 30]) {
        for (const noiseAmplitude of [10, 15, 20, 25, 30, 35, 40, 50]) {
          const series = buildSeries(base, step, noiseAmplitude)
          const result = computeLineChartAnalysis(series)

          const baseTrend = computeBaseTrend(result.rSquared)
          if (baseTrend !== 'weak') continue

          const mean = series.reduce((a, b) => a + b, 0) / series.length
          const relativeSlope = mean === 0 ? 0 : Math.abs(result.slope) / mean
          if (relativeSlope < 0.06) continue

          if (result.interpretation.trend === 'strong') {
            found = series
            break
          }
        }
        if (found) break
      }
      if (found) break
    }

    expect(found).not.toBeNull()
    const result = computeLineChartAnalysis(found as number[])
    expect(result.rSquared).not.toBeNull()
    const r2 = result.rSquared as number
    expect(r2).toBeGreaterThan(0.4)
    expect(r2).toBeLessThanOrEqual(0.75)
    expect(result.interpretation.trend).toBe('strong')
  })

  it('does not winsorize when there are fewer than 20 valid points', () => {
    const result = computeLineChartAnalysis([10, 20, 30, 40])
    expect(result.slope).toBeCloseTo(10, 10)
    expect(result.rSquared).not.toBeNull()
    expect(result.rSquared as number).toBeCloseTo(1, 10)
    expect(result.interpretation.trend).toBe('strong')
  })

  it('winsorizes when there are at least 20 valid points', () => {
    const values: Array<number | null> = Array.from({ length: 19 }, (_, i) => i * 10)
    values.push(1_000_000)

    const result = computeLineChartAnalysis(values)

    expect(result.slope).toBeGreaterThan(0)
    expect(result.rSquared).not.toBeNull()
    expect(result.rSquared as number).toBeGreaterThanOrEqual(0)
    expect(result.rSquared as number).toBeLessThanOrEqual(1)
  })

  it('upgrades trend from none to weak when relativeSlope is high enough', () => {
    // Many points, huge growth + noise to keep linearity low but direction strong.
    const values: Array<number | null> = []
    for (let i = 0; i < 25; i += 1) {
      values.push(i * 1000 + (i % 2 === 0 ? 0 : 8000))
    }

    const result = computeLineChartAnalysis(values)

    expect(result.slope).toBeGreaterThan(0)
    expect(result.rSquared).not.toBeNull()
    expect(result.interpretation.trend === 'weak' || result.interpretation.trend === 'strong').toBe(
      true,
    )
  })

  it('classifies trend thresholds correctly', () => {
    const strong = computeLineChartAnalysis([10, 20, 30, 40, 50])
    expect(strong.rSquared).not.toBeNull()
    expect(strong.interpretation.trend).toBe('strong')

    const undefinedTrend = computeLineChartAnalysis([0, 0, 0, 0])
    expect(undefinedTrend.rSquared).toBeNull()
    expect(undefinedTrend.interpretation.trend).toBe('none')
  })
})

describe('createAltTextForTrendLineChart', () => {
  it('handles dataset with empty lines without throwing', () => {
    const { translate } = createTranslateMock()
    const trendLineConfig = createTrendLineConfig({ $t: translate })

    expect(() =>
      createAltTextForTrendLineChart({
        dataset: { lines: [] },
        config: trendLineConfig,
      } as AltCopyArgs<TrendLineDataset, TrendLineConfig>),
    ).not.toThrow()
  })

  it('returns empty string when dataset is null', () => {
    const translateMock = createTranslateMock()
    const trendLineConfig = createTrendLineConfig({ $t: translateMock.translate })

    const result = createAltTextForTrendLineChart({
      dataset: null,
      config: trendLineConfig,
    } as AltCopyArgs<TrendLineDataset, TrendLineConfig>)

    expect(result).toBe('')
    expect(translateMock.calls).toHaveLength(0)
  })

  it('uses single-package prefix when there is one line', () => {
    const translateMock = createTranslateMock()
    const trendLineConfig = createTrendLineConfig({ $t: translateMock.translate })

    const result = createAltTextForTrendLineChart({
      dataset: createDatasetWithSingleLine([10, 20, 30, 40]),
      config: trendLineConfig,
    } as AltCopyArgs<TrendLineDataset, TrendLineConfig>)

    expect(result.startsWith('t:package.trends.copy_alt.single_package')).toBe(true)

    const keys = translateMock.calls.map(call => call.key)
    expect(keys).toContain('package.trends.copy_alt.single_package')
    expect(keys).toContain('package.trends.copy_alt.general_description')
    expect(keys).toContain('package.trends.copy_alt.analysis')
  })

  it('uses compare prefix when there are multiple lines', () => {
    const translateMock = createTranslateMock()
    const trendLineConfig = createTrendLineConfig({ $t: translateMock.translate })

    const result = createAltTextForTrendLineChart({
      dataset: createDatasetWithTwoLines([10, 20, 30, 40], [40, 30, 20, 10]),
      config: trendLineConfig,
    } as AltCopyArgs<TrendLineDataset, TrendLineConfig>)

    expect(result.startsWith('t:package.trends.copy_alt.compare')).toBe(true)

    const keys = translateMock.calls.map(call => call.key)
    expect(keys).toContain('package.trends.copy_alt.compare')
    expect(keys).toContain('package.trends.copy_alt.general_description')
    expect(keys).toContain('package.trends.copy_alt.analysis')
  })

  it('translates granularity through the static map for weekly', () => {
    const translateMock = createTranslateMock()
    const trendLineConfig = createTrendLineConfig({
      $t: translateMock.translate,
      granularity: 'weekly',
    })

    createAltTextForTrendLineChart({
      dataset: createDatasetWithSingleLine([10, 20, 30, 40]),
      config: trendLineConfig,
    } as AltCopyArgs<TrendLineDataset, TrendLineConfig>)

    const keys = translateMock.calls.map(call => call.key)
    expect(keys).toContain('package.trends.granularity_weekly')
  })

  it('falls back to weekly granularity key when granularity is not in the map', () => {
    const translateMock = createTranslateMock()
    const trendLineConfig = createTrendLineConfig({
      $t: translateMock.translate,
      granularity: 'day' as unknown as TrendLineConfig['granularity'],
    })

    createAltTextForTrendLineChart({
      dataset: createDatasetWithSingleLine([10, 20, 30, 40]),
      config: trendLineConfig,
    } as AltCopyArgs<TrendLineDataset, TrendLineConfig>)

    const keys = translateMock.calls.map(call => call.key)
    expect(keys).toContain('package.trends.granularity_weekly')
  })

  it('includes estimation notice when hasEstimation is true', () => {
    const translateMock = createTranslateMock()
    const trendLineConfig = createTrendLineConfig({
      $t: translateMock.translate,
      hasEstimation: true,
    })

    createAltTextForTrendLineChart({
      dataset: createDatasetWithSingleLine([10, 20, 30, 40]),
      config: trendLineConfig,
    } as AltCopyArgs<TrendLineDataset, TrendLineConfig>)

    const keys = translateMock.calls.map(call => call.key)
    expect(keys).toContain('package.trends.copy_alt.estimation')
  })

  it('uses plural estimation key when hasEstimation is true and multiple lines exist', () => {
    const translateMock = createTranslateMock()
    const trendLineConfig = createTrendLineConfig({
      $t: translateMock.translate,
      hasEstimation: true,
      formattedDatasetValues: [
        ['1', '2'],
        ['3', '4'],
      ],
    })

    createAltTextForTrendLineChart({
      dataset: createDatasetWithTwoLines([10, 20, 30, 40], [40, 30, 20, 10]),
      config: trendLineConfig,
    } as AltCopyArgs<TrendLineDataset, TrendLineConfig>)

    const keys = translateMock.calls.map(call => call.key)
    expect(keys).toContain('package.trends.copy_alt.estimations')
  })

  it('uses the correct trend translation key for a strong trend', () => {
    const translateMock = createTranslateMock()
    const trendLineConfig = createTrendLineConfig({
      $t: translateMock.translate,
      formattedDatasetValues: [['10', '40']],
    })

    createAltTextForTrendLineChart({
      dataset: createDatasetWithSingleLine([10, 20, 30, 40]),
      config: trendLineConfig,
    } as AltCopyArgs<TrendLineDataset, TrendLineConfig>)

    const keys = translateMock.calls.map(call => call.key)
    expect(keys).toContain('package.trends.copy_alt.trend_strong')
  })

  it('uses the correct trend translation key for undefined trend (flat series)', () => {
    const translateMock = createTranslateMock()
    const trendLineConfig = createTrendLineConfig({
      $t: translateMock.translate,
      formattedDatasetValues: [['5', '5']],
    })

    createAltTextForTrendLineChart({
      dataset: createDatasetWithSingleLine([5, 5, 5, 5]),
      config: trendLineConfig,
    } as AltCopyArgs<TrendLineDataset, TrendLineConfig>)

    const keys = translateMock.calls.map(call => call.key)
    expect(keys).toContain('package.trends.copy_alt.trend_none')
  })

  it('passes expected named parameters into analysis translation', () => {
    const translateMock = createTranslateMock()
    const numberFormatter = vi.fn((value: number) => `formatted:${value}`)

    const trendLineConfig = createTrendLineConfig({
      $t: translateMock.translate,
      numberFormatter,
      formattedDatasetValues: [['100', '200']],
      formattedDates: [
        { text: '2026-03-01', absoluteIndex: 0 },
        { text: '2026-03-10', absoluteIndex: 9 },
      ],
    })

    createAltTextForTrendLineChart({
      dataset: createDatasetWithSingleLine([100, 120, 140, 160, 180, 200]),
      config: trendLineConfig,
    } as AltCopyArgs<TrendLineDataset, TrendLineConfig>)

    const analysisCall = translateMock.calls.find(
      call => call.key === 'package.trends.copy_alt.analysis',
    )
    expect(analysisCall).toBeTruthy()

    const named = analysisCall?.named ?? {}
    expect(named).toHaveProperty('package_name', 'nuxt')
    expect(named).toHaveProperty('start_value', '100')
    expect(named).toHaveProperty('end_value', '200')
    expect(named).toHaveProperty('trend')
    expect(named).toHaveProperty('downloads_slope')

    expect(numberFormatter).toHaveBeenCalledTimes(1)
    expect(String(named.downloads_slope)).toMatch(/^formatted:/)
  })

  it('uses "-" fallback for missing formatted dates in general_description named parameters', () => {
    const translateMock = createTranslateMock()
    const trendLineConfig = createTrendLineConfig({
      $t: translateMock.translate,
      formattedDates: [],
    })

    createAltTextForTrendLineChart({
      dataset: createDatasetWithSingleLine([10, 20, 30, 40]),
      config: trendLineConfig,
    } as AltCopyArgs<TrendLineDataset, TrendLineConfig>)

    const generalDescriptionCall = translateMock.calls.find(
      call => call.key === 'package.trends.copy_alt.general_description',
    )
    expect(generalDescriptionCall).toBeTruthy()

    const named = generalDescriptionCall?.named ?? {}
    expect(named).toHaveProperty('start_date', '-')
    expect(named).toHaveProperty('end_date', '-')
  })

  it('passes watermark, granularity, and packages_analysis into general_description', () => {
    const translateMock = createTranslateMock()
    const trendLineConfig = createTrendLineConfig({
      $t: translateMock.translate,
      granularity: 'weekly',
      formattedDatasetValues: [
        ['10', '40'],
        ['40', '10'],
      ],
    })

    createAltTextForTrendLineChart({
      dataset: createDatasetWithTwoLines([10, 20, 30, 40], [40, 30, 20, 10]),
      config: trendLineConfig,
    } as AltCopyArgs<TrendLineDataset, TrendLineConfig>)

    const generalDescriptionCall = translateMock.calls.find(
      call => call.key === 'package.trends.copy_alt.general_description',
    )
    expect(generalDescriptionCall).toBeTruthy()

    const named = generalDescriptionCall?.named ?? {}
    expect(named).toHaveProperty('granularity')
    expect(named).toHaveProperty('packages_analysis')
    expect(named).toHaveProperty('watermark')
  })
})

describe('copyAltTextForTrendLineChart', () => {
  it('forwards createAltTextForTrendLineChart result to config.copy', async () => {
    const copyMock = vi.fn(async () => undefined)
    const config = createConfig({
      copy: copyMock,
      $t: ((key: string | number) => `t:${String(key)}`) as any,
      formattedDates: [{ text: '2026-03-01', absoluteIndex: 0 }],
      formattedDatasetValues: [['1', '2', '3']],
      numberFormatter: (value: number) => `nf:${value}`,
      granularity: 'weekly',
    })

    const dataset = createDataset()

    const expected = createAltTextForTrendLineChart({
      dataset,
      config,
    } as AltCopyArgs<TrendLineDataset, TrendLineConfig>)

    await copyAltTextForTrendLineChart({
      dataset,
      config,
    } as AltCopyArgs<TrendLineDataset, TrendLineConfig>)

    expect(copyMock).toHaveBeenCalledTimes(1)
    expect(copyMock).toHaveBeenCalledWith(expected)
  })
})

describe('createAltTextForVersionsBarChart', () => {
  it('handles an empty dataset without throwing', () => {
    const { translate } = createTranslateMock()
    const config = createVersionsBarConfigForTests({ $t: translate as any })

    expect(() =>
      createAltTextForVersionsBarChart({
        dataset: [],
        config,
      } as AltCopyArgs<VueUiHorizontalBarDatapoint[], VersionsBarConfig>),
    ).not.toThrow()
  })

  it('returns empty string when dataset is null (does not translate)', () => {
    const { translate, calls } = createTranslateMock()
    const config = createVersionsBarConfigForTests({ $t: translate as any })

    const result = createAltTextForVersionsBarChart({
      dataset: null,
      config,
    } as unknown as AltCopyArgs<VueUiHorizontalBarDatapoint[], VersionsBarConfig>)

    expect(result).toBe('')
    expect(calls).toHaveLength(0)
  })

  it('calls general_description with expected named params (major grouping)', () => {
    const { translate, calls } = createTranslateMock()

    const config = createVersionsBarConfigForTests({
      $t: translate as any,
      semverGroupingMode: 'major',
      dateRangeLabel: 'from 19 Feb to 25 Feb, 2026',
      packageName: 'nuxt',
      numberFormatter: (value: number) => `${value}M`,
    })

    const dataset = createVersionsBarDatasetForTests([10, 20, 30], ['2.0.x', '3.0.x', '4.0.x'])

    const result = createAltTextForVersionsBarChart({
      dataset,
      config,
    } as AltCopyArgs<VueUiHorizontalBarDatapoint[], VersionsBarConfig>)

    expect(result).toBe('t:package.versions.copy_alt.general_description')

    const keys = calls.map(c => c.key)
    expect(keys).toContain('package.versions.grouping_major')
    expect(keys).toContain('package.trends.copy_alt.watermark')
    expect(keys).toContain('package.versions.copy_alt.general_description')

    const generalCall = calls.find(c => c.key === 'package.versions.copy_alt.general_description')
    expect(generalCall).toBeTruthy()

    expect(generalCall?.named).toMatchObject({
      package_name: 'nuxt',
      versions_count: 3,
      first_version: '2.0.x',
      last_version: '4.0.x',
      date_range_label: 'from 19 Feb to 25 Feb, 2026',
      max_downloaded_version: '4.0.x',
      max_version_downloads: '30M',
    })

    expect(generalCall?.named).toHaveProperty(
      'semver_grouping_mode',
      't:package.versions.grouping_major',
    )
    expect(generalCall?.named).toHaveProperty('watermark', 't:package.trends.copy_alt.watermark')
  })

  it('uses grouping_minor when semverGroupingMode is not "major"', () => {
    const { translate, calls } = createTranslateMock()

    const config = createVersionsBarConfigForTests({
      $t: translate as any,
      semverGroupingMode: 'minor',
    })

    createAltTextForVersionsBarChart({
      dataset: createVersionsBarDatasetForTests([1, 2], ['v1', 'v2']),
      config,
    } as AltCopyArgs<VueUiHorizontalBarDatapoint[], VersionsBarConfig>)

    const keys = calls.map(c => c.key)
    expect(keys).toContain('package.versions.grouping_minor')
  })

  it('builds per_version_analysis in reverse order and excludes the max version', () => {
    const { translate, calls } = createTranslateMock()

    const config = createVersionsBarConfigForTests({
      $t: translate as any,
      numberFormatter: (value: number) => `${value}M`,
    })

    createAltTextForVersionsBarChart({
      dataset: createVersionsBarDatasetForTests([10, 20, 999, 40], ['v1', 'v2', 'v3', 'v4']),
      config,
    } as AltCopyArgs<VueUiHorizontalBarDatapoint[], VersionsBarConfig>)

    const perVersionCalls = calls.filter(
      c => c.key === 'package.versions.copy_alt.per_version_analysis',
    )
    expect(perVersionCalls).toHaveLength(3)

    expect(perVersionCalls[0]?.named).toMatchObject({ version: 'v4', downloads: '40M' })
    expect(perVersionCalls[1]?.named).toMatchObject({ version: 'v2', downloads: '20M' })
    expect(perVersionCalls[2]?.named).toMatchObject({ version: 'v1', downloads: '10M' })

    const generalCall = calls.find(c => c.key === 'package.versions.copy_alt.general_description')
    expect(generalCall).toBeTruthy()

    expect(generalCall?.named).toHaveProperty(
      'per_version_analysis',
      Array.from({ length: 3 }, () => 't:package.versions.copy_alt.per_version_analysis').join(
        ', ',
      ),
    )
  })

  it('treats null/undefined datapoint values as 0 for max selection and formatting', () => {
    const { translate, calls } = createTranslateMock()

    const config = createVersionsBarConfigForTests({
      $t: translate as any,
      numberFormatter: (value: number) => `${value}M`,
    })

    createAltTextForVersionsBarChart({
      dataset: createVersionsBarDatasetForTests([null, 5, undefined], ['v1', 'v2', 'v3']),
      config,
    } as AltCopyArgs<VueUiHorizontalBarDatapoint[], VersionsBarConfig>)

    const generalCall = calls.find(c => c.key === 'package.versions.copy_alt.general_description')
    expect(generalCall?.named).toMatchObject({
      max_downloaded_version: 'v2',
      max_version_downloads: '5M',
    })
  })
})

describe('copyAltTextForVersionsBarChart', () => {
  it('forwards createAltTextForVersionsBarChart result to config.copy', async () => {
    const copyMock = vi.fn(async () => undefined)

    const config = createVersionsBarConfigForTests({
      copy: copyMock,
      $t: ((key: string | number) => `t:${String(key)}`) as any,
      numberFormatter: (value: number) => `${value}M`,
      dateRangeLabel: 'RANGE',
      semverGroupingMode: 'major',
      packageName: 'pkg',
    })

    const dataset = createVersionsBarDatasetForTests([1, 2, 3], ['v1', 'v2', 'v3'])

    const expected = createAltTextForVersionsBarChart({
      dataset,
      config,
    } as AltCopyArgs<VueUiHorizontalBarDatapoint[], VersionsBarConfig>)

    await copyAltTextForVersionsBarChart({
      dataset,
      config,
    } as AltCopyArgs<VueUiHorizontalBarDatapoint[], VersionsBarConfig>)

    expect(copyMock).toHaveBeenCalledTimes(1)
    expect(copyMock).toHaveBeenCalledWith(expected)
  })
})

const timelineDataset = [
  {
    dependencyCount: 100,
    events: [],
    version: '4.0.0',
    totalSize: 120_000_000,
  },
  {
    dependencyCount: 80,
    events: [],
    version: '4.0.1',
    totalSize: 115_000_000,
  },
] as unknown as EnrichedTimelineSizeCacheEntry[]

describe('createAltTextForTimelineChart', () => {
  it('handles empty dataset without throwing', () => {
    const { translate } = createTranslateMock()
    const config = createTimelineConfig({ $t: translate })

    expect(() =>
      createAltTextForTimelineChart({
        dataset: [],
        config,
      } as AltCopyArgs<EnrichedTimelineSizeCacheEntry[], TimelineChartConfig>),
    ).not.toThrow()
  })

  it('returns empty string when dataset is null', () => {
    const translateMock = createTranslateMock()
    const config = createTimelineConfig({ $t: translateMock.translate })

    const result = createAltTextForTimelineChart({
      dataset: null,
      config,
    } as unknown as AltCopyArgs<EnrichedTimelineSizeCacheEntry[], TimelineChartConfig>)

    expect(result).toBe('')
    expect(translateMock.calls).toHaveLength(0)
  })

  it('returns an alt text', () => {
    const translateMock = createTranslateMock()
    const config = createTimelineConfig({ $t: translateMock.translate })

    const result = createAltTextForTimelineChart({
      dataset: timelineDataset,
      config,
    } as unknown as AltCopyArgs<EnrichedTimelineSizeCacheEntry[], TimelineChartConfig>)

    expect(result).toBe('t:package.timeline.chart.copy_alt.general_description')
    expect(translateMock.calls).toHaveLength(3)
  })
})

describe('copyAltTextForTimelineChart', () => {
  it('forwards createAltTextForTimelineChart result to config.copy', async () => {
    const copyMock = vi.fn(async () => undefined)
    const config = createTimelineConfig({ copy: copyMock })
    const expected = createAltTextForTimelineChart({
      dataset: timelineDataset,
      config,
    })

    await copyAltTextForTimelineChart({
      dataset: timelineDataset,
      config,
    } as AltCopyArgs<EnrichedTimelineSizeCacheEntry[], TimelineChartConfig>)

    expect(copyMock).toHaveBeenCalledTimes(1)
    expect(copyMock).toHaveBeenCalledWith(expected)
  })
})

const timelineStackbarDataset = [
  {
    name: 'vue',
    series: [100, 150, 200],
  },
  {
    name: 'vite',
    series: [50, 80, 40],
  },
  {
    name: 'nitro',
    series: [0, 20, 60],
  },
  {
    name: 'empty-package',
    series: [0, 0, 0],
  },
] as unknown as VueUiStackbarFormattedDatasetItem[]

describe('createAltTextForTimelineStackbar', () => {
  it('returns empty string when dataset is null', () => {
    const translateMock = createTranslateMock()
    const config = createTimelineStackbarConfig({ $t: translateMock.translate })

    const result = createAltTextForTimelineStackbar({
      dataset: null,
      config,
    } as unknown as AltCopyArgs<VueUiStackbarFormattedDatasetItem[], TimelineStackbarConfig>)

    expect(result).toBe('')
    expect(translateMock.calls).toHaveLength(0)
  })

  it('returns empty string when dataset is empty', () => {
    const translateMock = createTranslateMock()
    const config = createTimelineStackbarConfig({ $t: translateMock.translate })

    const result = createAltTextForTimelineStackbar({
      dataset: [],
      config,
    } as AltCopyArgs<VueUiStackbarFormattedDatasetItem[], TimelineStackbarConfig>)

    expect(result).toBe('')
    expect(translateMock.calls).toHaveLength(0)
  })

  it('calls general_description with expected stackbar totals and version bounds', () => {
    const translateMock = createTranslateMock()
    const config = createTimelineStackbarConfig({
      $t: translateMock.translate,
      versions: ['4.0.0', '4.0.1', '4.1.0'],
      numberFormatter: (value: number) => `nf:${value}`,
    })

    const result = createAltTextForTimelineStackbar({
      dataset: timelineStackbarDataset,
      config,
    } as AltCopyArgs<VueUiStackbarFormattedDatasetItem[], TimelineStackbarConfig>)

    expect(result).toBe('t:package.timeline.chart.copy_alt.general_description')

    const generalDescriptionCall = translateMock.calls.find(
      call => call.key === 'package.timeline.chart.copy_alt.general_description',
    )
    expect(generalDescriptionCall).toBeTruthy()

    expect(generalDescriptionCall?.named).toMatchObject({
      metric: 't:package.timeline.chart.dependency_size',
      package: 'nuxt',
      first: '4.0.0',
      last: '4.1.0',
      first_value: 'nf:150',
      last_value: 'nf:300',
      overall_progress_percentage: 100,
      watermark: 't:package.trends.copy_alt.watermark_top',
    })
    expect(generalDescriptionCall?.named?.key_changes).toBe(
      [
        't:package.timeline.chart.copy_alt.stackbar_top_segments',
        't:package.timeline.chart.copy_alt.stackbar_largest_increase',
        't:package.timeline.chart.copy_alt.stackbar_largest_decrease',
      ].join(' '),
    )
  })

  it('describes top segments sorted by last value and limited by maxSegments', () => {
    const translateMock = createTranslateMock()
    const config = createTimelineStackbarConfig({
      $t: translateMock.translate,
      maxSegments: 2,
      numberFormatter: (value: number) => `nf:${value}`,
    })

    createAltTextForTimelineStackbar({
      dataset: timelineStackbarDataset,
      config,
    } as AltCopyArgs<VueUiStackbarFormattedDatasetItem[], TimelineStackbarConfig>)

    const segmentShareCalls = translateMock.calls.filter(
      call => call.key === 'package.timeline.chart.copy_alt.stackbar_segment_share',
    )
    expect(segmentShareCalls).toHaveLength(2)
    expect(segmentShareCalls[0]?.named).toMatchObject({
      segment: 'vue',
      value: 'nf:200',
      percentage: '67%',
    })
    expect(segmentShareCalls[1]?.named).toMatchObject({
      segment: 'nitro',
      value: 'nf:60',
      percentage: '20%',
    })

    const topSegmentsCall = translateMock.calls.find(
      call => call.key === 'package.timeline.chart.copy_alt.stackbar_top_segments',
    )
    expect(topSegmentsCall?.named).toMatchObject({
      version: '4.1.0',
      segments: [
        't:package.timeline.chart.copy_alt.stackbar_segment_share',
        't:package.timeline.chart.copy_alt.stackbar_segment_share',
      ].join(', '),
    })
  })

  it('describes the largest increase and decrease between first and last versions', () => {
    const translateMock = createTranslateMock()
    const config = createTimelineStackbarConfig({
      $t: translateMock.translate,
      numberFormatter: (value: number) => `nf:${value}`,
    })

    createAltTextForTimelineStackbar({
      dataset: timelineStackbarDataset,
      config,
    } as AltCopyArgs<VueUiStackbarFormattedDatasetItem[], TimelineStackbarConfig>)

    const largestIncreaseCall = translateMock.calls.find(
      call => call.key === 'package.timeline.chart.copy_alt.stackbar_largest_increase',
    )
    expect(largestIncreaseCall?.named).toMatchObject({
      segment: 'vue',
      delta: 'nf:100',
    })

    const largestDecreaseCall = translateMock.calls.find(
      call => call.key === 'package.timeline.chart.copy_alt.stackbar_largest_decrease',
    )
    expect(largestDecreaseCall?.named).toMatchObject({
      segment: 'vite',
      delta: 'nf:10',
    })
  })

  it('uses percentageFormatter when provided', () => {
    const translateMock = createTranslateMock()
    const percentageFormatter = vi.fn((value: number) => `pf:${value}`)
    const config = createTimelineStackbarConfig({
      $t: translateMock.translate,
      maxSegments: 1,
      percentageFormatter,
    })

    createAltTextForTimelineStackbar({
      dataset: timelineStackbarDataset,
      config,
    } as AltCopyArgs<VueUiStackbarFormattedDatasetItem[], TimelineStackbarConfig>)

    const segmentShareCall = translateMock.calls.find(
      call => call.key === 'package.timeline.chart.copy_alt.stackbar_segment_share',
    )

    expect(percentageFormatter).toHaveBeenCalledWith(67)
    expect(segmentShareCall?.named).toHaveProperty('percentage', 'pf:67')
  })

  it('falls back to numeric positions when version labels are missing', () => {
    const translateMock = createTranslateMock()
    const config = createTimelineStackbarConfig({
      $t: translateMock.translate,
      versions: [],
    })

    createAltTextForTimelineStackbar({
      dataset: timelineStackbarDataset,
      config,
    } as AltCopyArgs<VueUiStackbarFormattedDatasetItem[], TimelineStackbarConfig>)

    const generalDescriptionCall = translateMock.calls.find(
      call => call.key === 'package.timeline.chart.copy_alt.general_description',
    )
    expect(generalDescriptionCall?.named).toMatchObject({
      first: '1',
      last: '3',
    })

    const topSegmentsCall = translateMock.calls.find(
      call => call.key === 'package.timeline.chart.copy_alt.stackbar_top_segments',
    )
    expect(topSegmentsCall?.named).toHaveProperty('version', '3')
  })
})

describe('copyAltTextForTimelineStackbar', () => {
  it('forwards createAltTextForTimelineStackbar result to config.copy', async () => {
    const copyMock = vi.fn(async () => undefined)
    const config = createTimelineStackbarConfig({ copy: copyMock })
    const expected = createAltTextForTimelineStackbar({
      dataset: timelineStackbarDataset,
      config,
    })

    await copyAltTextForTimelineStackbar({
      dataset: timelineStackbarDataset,
      config,
    } as AltCopyArgs<VueUiStackbarFormattedDatasetItem[], TimelineStackbarConfig>)

    expect(copyMock).toHaveBeenCalledTimes(1)
    expect(copyMock).toHaveBeenCalledWith(expected)
  })
})

type DownloadsHeatmapDataset = Parameters<typeof createAltTextFromDownloadsHeatmap>[0]['dataset']

// Rows match the component's Sunday-to-Saturday layout, so week starts are Sundays.
const heatmapWeekStarts = ['2026-03-01', '2026-03-08']
const firstHeatmapWeek = [5, 10, 20, 30, 40, 50, 5]
const secondHeatmapWeek = [10, 20, 30, 40, 50, 60, 10]

function createDownloadsHeatmapDataset(
  weeks: Array<Array<number | null>> = [firstHeatmapWeek, secondHeatmapWeek],
): DownloadsHeatmapDataset {
  const weekdays = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']

  return weekdays.map((name, weekdayIndex) => ({
    name,
    values: weeks.map(week => week[weekdayIndex] ?? null),
  }))
}

function createDownloadsHeatmapReportedDates(weekStarts: string[]): Set<string> {
  return new Set(
    weekStarts.flatMap(weekStart =>
      Array.from({ length: 7 }, (_, weekdayIndex) => {
        const date = new Date(`${weekStart}T00:00:00Z`)
        date.setUTCDate(date.getUTCDate() + weekdayIndex)
        return date.toISOString().slice(0, 10)
      }),
    ),
  )
}

function createDownloadsHeatmapConfig(
  overrides: Partial<DownloadsHeatmapAltConfig> = {},
): DownloadsHeatmapAltConfig {
  const { translate } = createTranslateMock()
  const weekStarts = overrides.weekStarts ?? heatmapWeekStarts

  return {
    packageName: '@scope/example',
    dateRange: { from: '2026-03-01', to: '2026-03-14' },
    weekStarts,
    reportedDates: createDownloadsHeatmapReportedDates(weekStarts),
    anomalousDates: new Set<string>(),
    locale: 'en-US',
    copy: vi.fn(async () => undefined),
    $t: translate,
    ...overrides,
  }
}

function findHeatmapTranslation(calls: TranslateCall[], name: string) {
  return calls.find(call => call.key === `package.trends.downloads_heatmap.copy_alt.${name}`)
}

describe('createAltTextFromDownloadsHeatmap', () => {
  it('returns an introduction, no-data message and watermark for an empty dataset', () => {
    const { translate, calls } = createTranslateMock()
    const config = createDownloadsHeatmapConfig({ $t: translate })

    const result = createAltTextFromDownloadsHeatmap({ dataset: [], config })

    expect(result).toBe(
      't:package.trends.downloads_heatmap.copy_alt.introduction ' +
        't:package.trends.downloads_heatmap.copy_alt.no_data ' +
        't:package.trends.copy_alt.watermark',
    )
    expect(
      calls.find(call => call.key === 'package.trends.downloads_heatmap.title')?.named,
    ).toEqual(config.dateRange)
    expect(findHeatmapTranslation(calls, 'introduction')?.named).toEqual({
      package_name: '@scope/example',
      date_range: 't:package.trends.downloads_heatmap.title',
    })
    expect(findHeatmapTranslation(calls, 'summary')).toBeUndefined()
  })

  it('uses the no-data message when all values are zero or null', () => {
    const { translate, calls } = createTranslateMock()
    const config = createDownloadsHeatmapConfig({ $t: translate })
    const dataset = createDownloadsHeatmapDataset([
      [0, 0, 0, 0, 0, 0, 0],
      [null, null, null, null, null, null, null],
    ])

    const result = createAltTextFromDownloadsHeatmap({ dataset, config })

    expect(result).toContain('t:package.trends.downloads_heatmap.copy_alt.no_data')
    expect(findHeatmapTranslation(calls, 'summary')).toBeUndefined()
    expect(findHeatmapTranslation(calls, 'peak')).toBeUndefined()
  })

  it('computes totals, averages, peak, busiest weekday and weekday/weekend averages', () => {
    const { translate, calls } = createTranslateMock()
    const config = createDownloadsHeatmapConfig({ $t: translate })

    const result = createAltTextFromDownloadsHeatmap({
      dataset: createDownloadsHeatmapDataset(),
      config,
    })

    expect(findHeatmapTranslation(calls, 'summary')?.named).toEqual({
      total: '380',
      average: '27',
      days: '14',
    })
    expect(findHeatmapTranslation(calls, 'peak')?.named).toEqual({
      date: 'March 13, 2026',
      downloads: '60',
    })
    expect(findHeatmapTranslation(calls, 'busiest_weekday')?.named).toEqual({
      weekday: 'Friday',
      average: '55',
    })
    expect(findHeatmapTranslation(calls, 'weekday_comparison')?.named).toEqual({
      weekdays: '35',
      weekends: '8',
    })
    expect(result).toContain('t:package.trends.downloads_heatmap.copy_alt.summary')
    expect(result).toContain('t:package.trends.copy_alt.watermark')
    expect(findHeatmapTranslation(calls, 'excluded_days')).toBeUndefined()
  })

  it('calculates the trend from complete weeks using localized signed percentages', () => {
    const { translate, calls } = createTranslateMock()
    const config = createDownloadsHeatmapConfig({ $t: translate })

    createAltTextFromDownloadsHeatmap({ dataset: createDownloadsHeatmapDataset(), config })

    expect(findHeatmapTranslation(calls, 'weekly_trend')?.named).toEqual({
      change: '+37.5%',
      first: '160',
      last: '220',
    })
  })

  it('excludes anomalous, unreported, null, zero and non-finite values', () => {
    const { translate, calls } = createTranslateMock()
    const reportedDates = createDownloadsHeatmapReportedDates(heatmapWeekStarts)
    reportedDates.delete('2026-03-13')
    const config = createDownloadsHeatmapConfig({
      $t: translate,
      reportedDates,
      anomalousDates: new Set(['2026-03-14']),
    })
    const dataset = createDownloadsHeatmapDataset([
      [5, null, 0, Number.NaN, Number.POSITIVE_INFINITY, 50, 5],
      [80, 10, 20, 30, 40, 60, 70],
    ])

    createAltTextFromDownloadsHeatmap({ dataset, config })

    expect(findHeatmapTranslation(calls, 'summary')?.named).toEqual({
      total: '240',
      average: '30',
      days: '8',
    })
    expect(findHeatmapTranslation(calls, 'peak')?.named).toEqual({
      date: 'March 8, 2026',
      downloads: '80',
    })
    expect(findHeatmapTranslation(calls, 'excluded_days')?.named).toEqual({ count: '6' })
    // the number picks the plural form; the formatted string is only for display
    expect(findHeatmapTranslation(calls, 'excluded_days')?.plural).toBe(6)
    expect(findHeatmapTranslation(calls, 'weekly_trend')).toBeUndefined()
  })

  it('omits the weekly trend when there is only one complete week', () => {
    const { translate, calls } = createTranslateMock()
    const config = createDownloadsHeatmapConfig({
      $t: translate,
      weekStarts: ['2026-03-01'],
    })

    createAltTextFromDownloadsHeatmap({
      dataset: createDownloadsHeatmapDataset([firstHeatmapWeek]),
      config,
    })

    expect(findHeatmapTranslation(calls, 'summary')?.named).toHaveProperty('days', '7')
    expect(findHeatmapTranslation(calls, 'weekly_trend')).toBeUndefined()
  })

  it('compares the first and last complete weeks even when an intermediate week is incomplete', () => {
    const { translate, calls } = createTranslateMock()
    const weekStarts = ['2026-03-01', '2026-03-08', '2026-03-15']
    const reportedDates = createDownloadsHeatmapReportedDates(weekStarts)
    reportedDates.delete('2026-03-09')
    const config = createDownloadsHeatmapConfig({
      $t: translate,
      weekStarts,
      reportedDates,
    })

    createAltTextFromDownloadsHeatmap({
      dataset: createDownloadsHeatmapDataset([
        firstHeatmapWeek,
        [10, 10, 10, 10, 10, 10, 10],
        secondHeatmapWeek,
      ]),
      config,
    })

    expect(findHeatmapTranslation(calls, 'weekly_trend')?.named).toEqual({
      change: '+37.5%',
      first: '160',
      last: '220',
    })
    expect(findHeatmapTranslation(calls, 'excluded_days')?.named).toEqual({ count: '1' })
  })

  it('omits the weekday/weekend comparison if no weekend data is reported', () => {
    const { translate, calls } = createTranslateMock()
    const reportedDates = createDownloadsHeatmapReportedDates(heatmapWeekStarts)
    for (const date of ['2026-03-01', '2026-03-07', '2026-03-08', '2026-03-14']) {
      reportedDates.delete(date)
    }
    const config = createDownloadsHeatmapConfig({ $t: translate, reportedDates })

    createAltTextFromDownloadsHeatmap({ dataset: createDownloadsHeatmapDataset(), config })

    expect(findHeatmapTranslation(calls, 'weekday_comparison')).toBeUndefined()
    expect(findHeatmapTranslation(calls, 'excluded_days')?.named).toEqual({ count: '4' })
  })

  it('formats dates, weekday names, numbers and percentages using the selected locale', () => {
    const { translate, calls } = createTranslateMock()
    const config = createDownloadsHeatmapConfig({ $t: translate, locale: 'fr-FR' })

    createAltTextFromDownloadsHeatmap({ dataset: createDownloadsHeatmapDataset(), config })

    expect(findHeatmapTranslation(calls, 'peak')?.named).toEqual({
      date: '13 mars 2026',
      downloads: '60',
    })
    expect(findHeatmapTranslation(calls, 'busiest_weekday')?.named).toEqual({
      weekday: 'vendredi',
      average: '55',
    })
    expect(findHeatmapTranslation(calls, 'weekly_trend')?.named).toEqual({
      change: new Intl.NumberFormat('fr-FR', {
        style: 'percent',
        maximumFractionDigits: 1,
        signDisplay: 'exceptZero',
      }).format(0.375),
      first: '160',
      last: '220',
    })
  })

  it('ignores columns that have no corresponding week start', () => {
    const { translate, calls } = createTranslateMock()
    const config = createDownloadsHeatmapConfig({
      $t: translate,
      weekStarts: ['2026-03-01'],
    })

    createAltTextFromDownloadsHeatmap({ dataset: createDownloadsHeatmapDataset(), config })

    expect(findHeatmapTranslation(calls, 'summary')?.named).toEqual({
      total: '160',
      average: '23',
      days: '7',
    })
    expect(findHeatmapTranslation(calls, 'weekly_trend')).toBeUndefined()
  })
})

describe('copyAltTextFromDownloadsHeatmap', () => {
  it('copies the exact generated alternative text once', async () => {
    const copy = vi.fn(async () => undefined)
    const config = createDownloadsHeatmapConfig({ copy })
    const dataset = createDownloadsHeatmapDataset()
    const expected = createAltTextFromDownloadsHeatmap({ dataset, config })
    await copyAltTextFromDownloadsHeatmap({ dataset, config })
    expect(copy).toHaveBeenCalledTimes(1)
    expect(copy).toHaveBeenCalledWith(expected)
  })
})

describe('sanitise', () => {
  it('returns the same string when no sanitisation is needed', () => {
    expect(sanitise('nuxt-package')).toBe('nuxt-package')
  })

  it('removes a leading @ character', () => {
    expect(sanitise('@nuxt/ui')).toBe('nuxt-ui')
  })

  it('removes only the first leading @ character', () => {
    expect(sanitise('@@scope/package')).toBe('@scope-package')
  })

  it('replaces forward slashes with dashes', () => {
    expect(sanitise('scope/package/name')).toBe('scope-package-name')
  })

  it('replaces backslashes with dashes', () => {
    expect(sanitise('scope\\package\\name')).toBe('scope-package-name')
  })

  it('replaces colon characters with dashes', () => {
    expect(sanitise('name:with:colons')).toBe('name-with-colons')
  })

  it('replaces invalid filename characters with dashes', () => {
    expect(sanitise('na<me>:"with"*?pipes|')).toBe('na-me---with---pipes-')
  })

  it('handles scoped package names correctly', () => {
    expect(sanitise('@scope/package')).toBe('scope-package')
  })

  it('replaces mixed invalid characters in a single string', () => {
    expect(sanitise('@scope/package:name*test?value<foo>|bar')).toBe(
      'scope-package-name-test-value-foo--bar',
    )
  })

  it('returns an empty string when given an empty string', () => {
    expect(sanitise('')).toBe('')
  })
})

describe('insertLineBreaks', () => {
  it('returns an empty string when text is not a string', () => {
    expect(insertLineBreaks(null as unknown as string)).toBe('')
    expect(insertLineBreaks(undefined as unknown as string)).toBe('')
    expect(insertLineBreaks(42 as unknown as string)).toBe('')
    expect(insertLineBreaks({} as unknown as string)).toBe('')
  })

  it('returns the original text when maxCharactersPerLine is not a positive integer', () => {
    expect(insertLineBreaks('hello world', 0)).toBe('hello world')
    expect(insertLineBreaks('hello world', -1)).toBe('hello world')
    expect(insertLineBreaks('hello world', 2.5)).toBe('hello world')
    expect(insertLineBreaks('hello world', Number.NaN)).toBe('hello world')
  })

  it('returns the same text when it already fits on one line', () => {
    expect(insertLineBreaks('hello world', 24)).toBe('hello world')
  })

  it('breaks text into multiple lines on word boundaries', () => {
    expect(insertLineBreaks('hello world again', 11)).toBe('hello world\nagain')
  })

  it('preserves a single space between words when collapsing whitespace', () => {
    expect(insertLineBreaks('hello     world', 24)).toBe('hello world')
  })

  it('ignores leading and trailing whitespace', () => {
    expect(insertLineBreaks('   hello world   ', 24)).toBe('hello world')
  })

  it('handles tabs and newlines as whitespace separators', () => {
    expect(insertLineBreaks('hello\tworld\nagain', 11)).toBe('hello world\nagain')
  })

  it('starts a new line when adding a word would exceed the limit', () => {
    expect(insertLineBreaks('one two three', 7)).toBe('one two\nthree')
  })

  it('keeps a word on the current line when it exactly matches the limit', () => {
    expect(insertLineBreaks('abc def', 7)).toBe('abc def')
  })

  it('splits a long token into chunks when it exceeds the limit', () => {
    expect(insertLineBreaks('abcdefghijkl', 5)).toBe('abcde\nfghij\nkl')
  })

  it('pushes the current line before splitting a long token', () => {
    expect(insertLineBreaks('hello abcdefghij', 5)).toBe('hello\nabcde\nfghij')
  })

  it('continues building lines after a split long token', () => {
    expect(insertLineBreaks('abcdefghij klm nop', 5)).toBe('abcde\nfghij\nklm\nnop')
  })

  it('handles multiple consecutive long tokens', () => {
    expect(insertLineBreaks('abcdefghijk lmnopqrs', 4)).toBe('abcd\nefgh\nijk\nlmno\npqrs')
  })

  it('returns an empty string for an empty input string', () => {
    expect(insertLineBreaks('', 24)).toBe('')
  })

  it('returns an empty string for a whitespace-only string', () => {
    expect(insertLineBreaks('     ', 24)).toBe('')
    expect(insertLineBreaks('\n\t  ', 24)).toBe('')
  })

  it('uses the default maxCharactersPerLine value when omitted', () => {
    expect(insertLineBreaks('one two three four five six')).toBe('one two three four five\nsix')
  })
})

describe('applyEllipsis', () => {
  it('returns an empty string when text is not a string', () => {
    expect(applyEllipsis(null as unknown as string)).toBe('')
    expect(applyEllipsis(undefined as unknown as string)).toBe('')
    expect(applyEllipsis(42 as unknown as string)).toBe('')
    expect(applyEllipsis({} as unknown as string)).toBe('')
  })

  it('returns the original text when maxLength is not a positive integer', () => {
    expect(applyEllipsis('touching grass', 0)).toBe('touching grass')
    expect(applyEllipsis('touching grass', -1)).toBe('touching grass')
    expect(applyEllipsis('touching grass', 2.5)).toBe('touching grass')
    expect(applyEllipsis('touching grass', Number.NaN)).toBe('touching grass')
  })

  it('returns the original text when its length is less than maxLength', () => {
    expect(applyEllipsis('grass', 10)).toBe('grass')
  })

  it('returns the original text when its length is equal to maxLength', () => {
    expect(applyEllipsis('grass', 5)).toBe('grass')
  })

  it('truncates the text and appends an ellipsis when its length exceeds maxLength', () => {
    expect(applyEllipsis('grass touching', 5)).toBe('grass...')
  })

  it('uses the default maxLength when omitted', () => {
    const text = 'n'.repeat(46)
    expect(applyEllipsis(text)).toBe(`${'n'.repeat(45)}...`)
  })

  it('returns an empty string for an empty input string', () => {
    expect(applyEllipsis('')).toBe('')
  })

  it('handles maxLength equal to 1', () => {
    expect(applyEllipsis('grass', 1)).toBe('g...')
  })

  it('preserves whitespace within the truncated portion', () => {
    expect(applyEllipsis('you need to touch grass', 13)).toBe('you need to t...')
  })
})
