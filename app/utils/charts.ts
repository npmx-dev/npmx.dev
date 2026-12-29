import type {
  AltCopyArgs,
  VueUiHorizontalBarConfig,
  VueUiHorizontalBarDatapoint,
  VueUiScatterConfig,
  VueUiScatterSeries,
  VueUiXyConfig,
  VueUiXyDatasetLineItem,
  VueUiStackbarConfig,
  VueUiStackbarFormattedDatasetItem,
} from 'vue-data-ui'
import type { VueUiHeatmapDatasetItem } from 'vue-data-ui/vue-ui-heatmap'
import type { ChartTimeGranularity } from '~/types/chart'
import { addDays, parseIsoDate, toIsoDate } from '~/utils/date'

interface SubEvent {
  key: string
  state: 'success' | 'error' | 'warn'
  icon: string
  text: string
}

export function sum(numbers: number[]): number {
  return numbers.reduce((a, b) => a + b, 0)
}

export function chunkIntoWeeks<T>(items: T[], weekSize = 7): T[][] {
  const result: T[][] = []
  for (let index = 0; index < items.length; index += weekSize) {
    result.push(items.slice(index, index + weekSize))
  }
  return result
}

export function buildWeeklyEvolutionFromDaily(
  daily: Array<{ day: string; downloads: number }>,
): Array<{ weekStart: string; weekEnd: string; downloads: number }> {
  const weeks = chunkIntoWeeks(daily, 7)
  return weeks.map(weekDays => {
    const weekStart = weekDays[0]?.day ?? ''
    const weekEnd = weekDays[weekDays.length - 1]?.day ?? ''
    const downloads = sum(weekDays.map(d => d.downloads))
    return { weekStart, weekEnd, downloads }
  })
}

// Statistics & Interpretation utilities

export function clamp(value: number, minValue: number, maxValue: number): number {
  if (value < minValue) return minValue
  if (value > maxValue) return maxValue
  return value
}

/**
 * Computes a quantile value from a sorted numeric array using linear interpolation.
 *
 * The input array must already be sorted in ascending order.
 * The function does not sort the array internally.
 *
 * Behavior:
 * - If the array is empty → returns 0
 * - If quantileValue <= 0 → returns the first element
 * - If quantileValue >= 1 → returns the last element
 * - Otherwise → returns the interpolated value between the two nearest ranks
 *
 * The quantile is computed using the "linear interpolation between closest ranks" method:
 *
 *   position = (n - 1) * q
 *
 * where:
 *   n = number of elements
 *   q = quantileValue (between 0 and 1)
 *
 * The result is interpolated between the floor and ceil positions.
 *
 * @example quantile([1, 2, 3, 4], 0.5) // 2.5
 * @param sortedValues Sorted array of numeric values (ascending order)
 * @param quantileValue Quantile to compute (typically between 0 and 1)
 * @returns The computed quantile value
 */
export function quantile(sortedValues: number[], quantileValue: number): number {
  const length = sortedValues.length

  if (length === 0) return 0

  if (quantileValue <= 0) {
    const first = sortedValues[0]
    return first === undefined ? 0 : first
  }

  if (quantileValue >= 1) {
    const last = sortedValues[length - 1]
    return last === undefined ? 0 : last
  }

  const position = (length - 1) * quantileValue
  const lowerIndex = Math.floor(position)
  const upperIndex = Math.ceil(position)
  const weight = position - lowerIndex
  const lower = sortedValues[lowerIndex]!
  const upper = sortedValues[upperIndex]!

  return lower + (upper - lower) * weight
}

/**
 * Applies winsorization to a numeric array.
 *
 * Winsorization limits extreme values by clamping them to percentile-based bounds
 * instead of removing them. Values below the lower quantile are replaced with the
 * lower quantile value, and values above the upper quantile are replaced with the
 * upper quantile value.
 *
 * This reduces the influence of outliers while preserving:
 * - The original array length
 * - The original order of elements
 *
 * Does not mutate the input array.
 *
 * @param values Array of numeric values
 * @param lowerQuantile Lower percentile boundary (between 0 and 1)
 * @param upperQuantile Upper percentile boundary (between 0 and 1)
 * @returns A new array with values clamped to the computed quantile bounds
 */
export function winsorize(
  values: number[],
  lowerQuantile: number,
  upperQuantile: number,
): number[] {
  const sorted = values.toSorted((a, b) => a - b)
  const lowerBound = quantile(sorted, lowerQuantile)
  const upperBound = quantile(sorted, upperQuantile)
  return values.map(v => clamp(v, lowerBound, upperBound))
}

export type LineChartAnalysis = {
  mean: number
  standardDeviation: number
  coefficientOfVariation: number | null
  slope: number
  rSquared: number | null
  interpretation: {
    volatility: 'very_stable' | 'moderate' | 'volatile' | 'undefined'
    trend: 'strong' | 'weak' | 'none' | 'undefined'
  }
}

/**
 * Computes descriptive statistics and trend analysis for a numeric time series.
 *
 * - Ignores null and undefined values
 * - Preserves original indexes for regression (gaps do not shift time)
 * - Computes absolute and relative volatility
 * - Fits a linear regression to estimate directional trend
 * - Applies optional winsorization (5th–95th percentile) for datasets >= 20 points
 *   to reduce outlier influence on regression
 *
 * Returned metrics:
 *
 * - mean: arithmetic mean of valid values
 * - standardDeviation: population standard deviation
 * - coefficientOfVariation: relative volatility (std / mean), or null when mean is 0
 * - slope: regression slope (change per time step)
 * - rSquared: linear fit consistency (0–1), or null when undefined
 * - interpretation:
 *     - volatility: qualitative stability classification
 *     - trend: qualitative trend classification derived from:
 *         - rSquared (linearity / consistency)
 *         - relativeSlope (|slope| normalized by typical level)
 *
 * Trend classification logic:
 * - Base classification comes from rSquared
 * - May be upgraded when directional magnitude (relativeSlope)
 *   exceeds configured thresholds
 *
 * Edge cases:
 * - Empty input: fully undefined interpretation
 * - Single value: no trend, very stable
 * - Zero variance: rSquared null
 *
 * @param values Array of numeric values (can contain null)
 * @returns LineChartAnalysis object with statistics and qualitative interpretation
 */
export function computeLineChartAnalysis(values: Array<number | null>): LineChartAnalysis {
  const indexedValues: Array<{ value: number; index: number }> = []

  for (let i = 0; i < values.length; i += 1) {
    const v = values[i]
    if (v === null || v === undefined) continue
    indexedValues.push({ value: v, index: i })
  }

  const n = indexedValues.length

  if (n === 0) {
    return {
      mean: 0,
      standardDeviation: 0,
      coefficientOfVariation: null,
      slope: 0,
      rSquared: null,
      interpretation: {
        volatility: 'undefined',
        trend: 'undefined',
      },
    }
  }

  if (n === 1) {
    const onlyValue = indexedValues[0]?.value ?? 0
    return {
      mean: onlyValue,
      standardDeviation: 0,
      coefficientOfVariation: null,
      slope: 0,
      rSquared: null,
      interpretation: {
        volatility: 'very_stable',
        trend: 'none',
      },
    }
  }

  // oxlint-disable-next-line eslint/no-underscore-dangle
  let _sum = 0
  for (const entry of indexedValues) {
    _sum += entry.value
  }
  const mean = _sum / n

  let varianceSum = 0
  for (const entry of indexedValues) {
    const diff = entry.value - mean
    varianceSum += diff * diff
  }
  const standardDeviation = Math.sqrt(varianceSum / n)

  const coefficientOfVariation = mean === 0 ? null : standardDeviation / mean

  const originalYValues: number[] = []
  for (const entry of indexedValues) {
    originalYValues.push(entry.value)
  }

  /**
   * Apply winsorization (5th–95th percentile) only when the dataset is large enough.
   *
   * For small samples, percentile bounds can fall inside the true min/max,
   * which would artificially clamp endpoints and distort perfectly linear trends:
   *
   * - If we have enough observations (>= 20), use winsorization to reduce outlier influence
   * - If the sample is small, we keep original values to preserve exact statistical properties and
   *   avoid biasing regression results
   */
  const winsorizedYValues =
    originalYValues.length >= 20 ? winsorize(originalYValues, 0.05, 0.95) : originalYValues

  let sumX = 0
  let sumY = 0
  let sumXY = 0
  let sumXX = 0

  for (let i = 0; i < indexedValues.length; i += 1) {
    const entry = indexedValues[i]
    const y = winsorizedYValues[i]

    if (entry === undefined || y === undefined) continue

    const x = entry.index

    sumX += x
    sumY += y
    sumXY += x * y
    sumXX += x * x
  }

  const denominator = n * sumXX - sumX * sumX
  const slope = denominator === 0 ? 0 : (n * sumXY - sumX * sumY) / denominator

  let rSquared: number | null = null

  if (denominator !== 0) {
    const meanY = sumY / n
    const intercept = (sumY - slope * sumX) / n

    let ssTotal = 0
    let ssResidual = 0

    for (let i = 0; i < indexedValues.length; i += 1) {
      const entry = indexedValues[i]
      const y = winsorizedYValues[i]
      if (entry === undefined || y === undefined) continue
      const x = entry.index
      const diff = y - meanY
      ssTotal += diff * diff
      const predicted = slope * x + intercept
      const residual = y - predicted
      ssResidual += residual * residual
    }

    if (ssTotal !== 0) {
      rSquared = 1 - ssResidual / ssTotal
    }
  }

  let volatility: LineChartAnalysis['interpretation']['volatility'] = 'undefined'

  if (coefficientOfVariation !== null) {
    if (coefficientOfVariation < 0.1) volatility = 'very_stable'
    else if (coefficientOfVariation < 0.25) volatility = 'moderate'
    else volatility = 'volatile'
  }

  let robustMeanY = 0
  if (winsorizedYValues.length > 0) {
    robustMeanY = sum(winsorizedYValues) / winsorizedYValues.length
  }
  const relativeSlope = robustMeanY === 0 ? 0 : Math.abs(slope) / robustMeanY

  let trend: LineChartAnalysis['interpretation']['trend'] = 'undefined'

  if (standardDeviation === 0) {
    trend = 'none'
  } else if (rSquared !== null) {
    if (rSquared > 0.75) {
      trend = 'strong'
    } else if (rSquared > 0.4) {
      trend = 'weak'
    } else {
      trend = 'none'
    }

    if (trend === 'none') {
      if (relativeSlope >= 0.03) trend = 'weak'
    } else if (trend === 'weak') {
      if (relativeSlope >= 0.06) trend = 'strong'
    }
  }

  return {
    mean,

    /**
     * Standard deviation : absolute volatility
     * - expressed in the same unit as the data (e.j. number of downloads).
     * - How widely values fluctuate around the average
     * - A higher value signals data instability
     */
    standardDeviation,

    /**
     * Coefficient of variation : relative volatility
     * - expressed as a decimal from 0 to 1
     * - calculation: standard deviation / mean
     * |---------------|----------------------------------------------------------|
     * | VALUE         | INTERPRETATION                                           |
     * |---------------|----------------------------------------------------------|
     * | < 0.1         | stable                                                   |
     * | 0.1 - 0.25    | moderate fluctuation                                     |
     * | > 0.25        | volatile                                                 |
     * |---------------|----------------------------------------------------------|
     */
    coefficientOfVariation,

    /**
     * Slope: by how much the data increases / decreases per unit of time
     * - expressed in the same unit as the data (e.j. number of downloads)
     * - Signals the speed of change
     */
    slope,

    /**
     * Linearity / consistency of the fitted regression
     * |---------------|----------------------------------------------------------|
     * | VALUE         | INTERPRETATION                                           |
     * |---------------|----------------------------------------------------------|
     * | close to 1    | very consistent linear pattern                           |
     * | 0.4 - 0.75    | moderate linear structure                                |
     * | close to 0    | weak / noisy linear structure                            |
     * | null          | flat or insufficient variance                            |
     * |---------------|----------------------------------------------------------|
     */
    rSquared,

    /**
     * Human readable trends interpretation from which translations can be generated
     */
    interpretation: {
      /**
       * How stable the series is compared to the mean
       * |---------------|----------------------------------------------------------|
       * | VALUE         | INTERPRETATION                                           |
       * |---------------|----------------------------------------------------------|
       * | "very_stable" | values fluctuate very little relative to the mean        |
       * | "moderate"    | noticeable variation, but still within a reasonable band |
       * | "volatile"    | inconsistent activity (swings, spikes, bursts)           |
       * | "undefined"   | uncomputable (0 mean, no data)                           |
       * |---------------|----------------------------------------------------------|
       */
      volatility,

      /**
       * Trend classification derived from:
       * - rSquared (linearity / consistency)
       * - relativeSlope (magnitude of change relative to typical level)
       *
       * A trend can be upgraded when directional strength is high,
       * even if linearity is only moderate.
       *
       * |---------------|----------------------------------------------------------|
       * | VALUE         | INTERPRETATION                                           |
       * |---------------|----------------------------------------------------------|
       * | "strong"      | clear and meaningful directional movement                |
       * | "weak"        | some directional structure exists                        |
       * | "none"        | little to no meaningful directional movement, flat       |
       * | "undefined"   | insufficient data to determine a trend                   |
       * |---------------|----------------------------------------------------------|
       */
      trend,
    },
  }
}

export type TrendLineDataset = {
  lines: VueUiXyDatasetLineItem[]
  [key: string]: unknown
} | null

type TrendTranslateKey = number | 'package.trends.y_axis_label' | (string & {})

type TrendTranslateFunction = {
  (key: TrendTranslateKey): string
  (key: TrendTranslateKey, named: Record<string, unknown>): string
  (key: TrendTranslateKey, named: Record<string, unknown>, plural: number): string
  (key: TrendTranslateKey, named: Record<string, unknown>, options: Record<string, unknown>): string
}

export type TrendLineConfig = VueUiXyConfig & {
  formattedDates: Array<{ text: string; absoluteIndex: number }> // from vue-data-ui
  hasEstimation: boolean // from the TrendsChart component
  formattedDatasetValues: Array<string[]>
  granularity: ChartTimeGranularity // from the TrendsChart component
  copy: (text: string) => Promise<void>
  $t: TrendTranslateFunction
  numberFormatter: (value: number) => string
}

export type VersionsBarConfig = VueUiHorizontalBarConfig & {
  copy: (text: string) => Promise<void>
  $t: TrendTranslateFunction
  numberFormatter: (value: number) => string
  dateRangeLabel: string
  semverGroupingMode: string
  packageName: string
}

export type FacetBarChartConfig = VueUiHorizontalBarConfig & {
  facet: string // translated
  description: string // translated
  copy: (text: string) => Promise<void>
  $t: TrendTranslateFunction
}

type TimelineSizeDependencyBreakdown = {
  name: string
  size: number
}

export type TimelineSizeCacheValue = {
  totalSize: number
  dependencyCount: number
  selfSize: number
  dependencies: TimelineSizeDependencyBreakdown[]
}

type ConvertedTimelineSizeCacheEntry = TimelineSizeCacheValue & {
  name: string
}

export type EnrichedTimelineSizeCacheEntry = ConvertedTimelineSizeCacheEntry & {
  version: string
  time?: string
  license?: string
  type?: string
  hasTypes?: boolean
  hasTrustedPublisher?: boolean
  hasProvenance?: boolean
  tags: string[]
  events: SubEvent[]
  hasPositive: boolean
  hasNegative: boolean
  hasError: boolean
}

export type TimelineChartMetric = 'totalSize' | 'dependencyCount' | 'dependencySize'

export type TimelineChartConfig = VueUiXyConfig & {
  metric: TimelineChartMetric
  packageName: string
  copy: (text: string) => Promise<void>
  $t: TrendTranslateFunction
  numberFormatter: (value: number) => string
}

export type TimelineStackbarConfig = VueUiStackbarConfig & {
  packageName: string
  versions: string[]
  copy: (text: string) => Promise<void>
  $t: TrendTranslateFunction
  numberFormatter: (value: number) => string
  percentageFormatter?: (value: number) => string
  maxSegments?: number
}

type TimelineStackbarSegmentAnalysis = {
  name: string
  firstValue: number
  lastValue: number
  delta: number
  lastShare: number
  maxValue: number
  maxVersion: string
}

function getTimelineStackbarTotalAt(
  dataset: VueUiStackbarFormattedDatasetItem[],
  index: number,
): number {
  return sum(dataset.map(item => item.series[index] ?? 0))
}

function formatTimelineStackbarPercentage(config: TimelineStackbarConfig, ratio: number): string {
  const percentage = Math.round(ratio * 100)
  return config.percentageFormatter?.(percentage) ?? `${percentage}%`
}

// Used for TrendsChart.vue
export function createAltTextForTrendLineChart({
  dataset,
  config,
}: AltCopyArgs<TrendLineDataset, TrendLineConfig>): string {
  if (!dataset) return ''

  const analysis = dataset.lines.map(({ name, series }) => ({
    name,
    ...computeLineChartAnalysis(series),
    dates: config.formattedDates,
    hasEstimation: config.hasEstimation,
  }))

  const granularityKeyByGranularity: Record<string, string> = {
    daily: 'package.trends.granularity_daily',
    weekly: 'package.trends.granularity_weekly',
    monthly: 'package.trends.granularity_monthly',
    yearly: 'package.trends.granularity_yearly',
  }

  const granularityKey =
    granularityKeyByGranularity[config.granularity] ?? 'package.trends.granularity_weekly'

  const granularity = String(config.$t(granularityKey)).toLocaleLowerCase()

  const packages_analysis = analysis
    .map((pkg, i) => {
      const trendText = (() => {
        switch (pkg.interpretation.trend) {
          case 'none':
            return config.$t('package.trends.copy_alt.trend_none')
          case 'weak':
            return config.$t('package.trends.copy_alt.trend_weak')
          case 'strong':
            return config.$t('package.trends.copy_alt.trend_strong')
          case 'undefined':
          default:
            return config.$t('package.trends.copy_alt.trend_undefined')
        }
      })()

      return config.$t('package.trends.copy_alt.analysis', {
        package_name: pkg.name,
        start_value: config.formattedDatasetValues[i]?.[0] ?? 0,
        end_value: config.formattedDatasetValues[i]?.at(-1) ?? 0,
        trend: trendText,
        downloads_slope: config.numberFormatter(pkg.slope),
      })
    })
    .join(', ')

  const isSinglePackage = analysis.length === 1

  const estimation_notice = config.hasEstimation
    ? ` ${
        isSinglePackage
          ? config.$t('package.trends.copy_alt.estimation')
          : config.$t('package.trends.copy_alt.estimations')
      }`
    : ''

  const compareText = `${config.$t('package.trends.copy_alt.compare', {
    packages: analysis.map(a => a.name).join(', '),
  })} `

  const singlePackageText = `${config.$t('package.trends.copy_alt.single_package', {
    package: analysis?.[0]?.name ?? '',
  })} `

  const generalAnalysis = config.$t('package.trends.copy_alt.general_description', {
    start_date: analysis?.[0]?.dates[0]?.text ?? '-',
    end_date: analysis?.[0]?.dates.at(-1)?.text ?? '-',
    granularity,
    packages_analysis,
    watermark: config.$t('package.trends.copy_alt.watermark'),
    estimation_notice,
  })

  return (isSinglePackage ? singlePackageText : compareText) + generalAnalysis
}

export async function copyAltTextForTrendLineChart({
  dataset,
  config,
}: AltCopyArgs<TrendLineDataset, TrendLineConfig>) {
  const altText = createAltTextForTrendLineChart({ dataset, config })
  await config.copy(altText)
}

// Used for VersionDistribution.vue
export function createAltTextForVersionsBarChart({
  dataset,
  config,
}: AltCopyArgs<VueUiHorizontalBarDatapoint[], VersionsBarConfig>) {
  if (!dataset) return ''

  const versions = dataset.map(({ name, value, index }) => ({
    index,
    name,
    rawDownloads: value ?? 0,
    downloads: config.numberFormatter(value ?? 0),
  }))

  const versionWithMaxDownloads =
    versions.length > 0
      ? versions.reduce((max, current) => (current.rawDownloads > max.rawDownloads ? current : max))
      : undefined

  const per_version_analysis = versions
    .toReversed()
    .filter(v => v.index !== versionWithMaxDownloads?.index)
    .map(v =>
      config.$t(`package.versions.copy_alt.per_version_analysis`, {
        version: v?.name ?? '-',
        downloads: v?.downloads ?? '-',
      }),
    )
    .join(', ')

  const semver_grouping_mode =
    config.semverGroupingMode === 'major'
      ? config.$t('package.versions.grouping_major')
      : config.$t('package.versions.grouping_minor')

  const altText = `${config.$t('package.versions.copy_alt.general_description', {
    package_name: config.packageName,
    versions_count: versions?.length,
    semver_grouping_mode: semver_grouping_mode.toLocaleLowerCase(),
    first_version: versions[0]?.name ?? '-',
    last_version: versions.at(-1)?.name ?? '-',
    date_range_label: config.dateRangeLabel ?? '-',
    max_downloaded_version: versionWithMaxDownloads?.name ?? '-',
    max_version_downloads: versionWithMaxDownloads?.downloads ?? '-',
    per_version_analysis,
    watermark: config.$t('package.trends.copy_alt.watermark'),
  })}`

  return altText
}

export async function copyAltTextForVersionsBarChart({
  dataset,
  config,
}: AltCopyArgs<VueUiHorizontalBarDatapoint[], VersionsBarConfig>) {
  const altText = createAltTextForVersionsBarChart({ dataset, config })
  await config.copy(altText)
}

// Used for FacetBarChart.vue
function createAltTextForCompareFacetBarChart({
  dataset,
  config,
}: AltCopyArgs<VueUiHorizontalBarDatapoint[], FacetBarChartConfig>) {
  if (!dataset) return ''
  const { facet, description, $t } = config

  const packages = dataset.map(d => d.name).join(', ')
  const facet_analysis = dataset
    .map(d =>
      $t('package.trends.copy_alt.facet_bar_analysis', {
        package_name: d.name,
        value: d.formattedValue,
      }),
    )
    .join(' ')

  const altText = `${config.$t('package.trends.copy_alt.facet_bar_general_description', {
    packages,
    facet,
    description,
    facet_analysis,
    watermark: config.$t('package.trends.copy_alt.watermark'),
  })}`

  return altText
}

export async function copyAltTextForCompareFacetBarChart({
  dataset,
  config,
}: AltCopyArgs<VueUiHorizontalBarDatapoint[], FacetBarChartConfig>) {
  const altText = createAltTextForCompareFacetBarChart({ dataset, config })
  await config.copy(altText)
}

type CompareScatterChartConfig = VueUiScatterConfig & {
  copy: (text: string) => Promise<void>
  $t: TrendTranslateFunction
  x: {
    label: string
    formatter: (v: number) => string
  }
  y: {
    label: string
    formatter: (v: number) => string
  }
}

// Used for FacetScatterChart.vue
function createAltTextForCompareScatterChart({
  dataset,
  config,
}: AltCopyArgs<VueUiScatterSeries[], CompareScatterChartConfig>) {
  if (!dataset) return ''

  const { x, y } = config
  const { label: labelX, formatter: formatterX } = x
  const { label: labelY, formatter: formatterY } = y

  const datapoints = dataset.map(d => {
    const rawX = d.values?.[0]?.x ?? 0
    const rawY = d.values?.[0]?.y ?? 0
    const name = d.fullName ?? ''

    return {
      x: formatterX(rawX),
      y: formatterY(rawY),
      name,
    }
  })

  const analysis = datapoints
    .map(d =>
      config.$t('compare.scatter_chart.copy_alt.analysis', {
        package: d.name,
        x_name: labelX,
        y_name: labelY,
        x_value: d.x,
        y_value: d.y,
      }),
    )
    .join(', ')

  const altText = config.$t('compare.scatter_chart.copy_alt.description', {
    x_name: labelX,
    y_name: labelY,
    packages: datapoints.map(d => d.name).join(', '),
    analysis,
    watermark: config.$t('package.trends.copy_alt.watermark'),
  })

  return altText
}

export async function copyAltTextForCompareScatterChart({
  dataset,
  config,
}: AltCopyArgs<VueUiScatterSeries[], CompareScatterChartConfig>) {
  const altText = createAltTextForCompareScatterChart({ dataset, config })
  await config.copy(altText)
}

// Used for TimelineChart.vue (total size and dependency count line charts)
export function createAltTextForTimelineChart({
  dataset,
  config,
}: AltCopyArgs<EnrichedTimelineSizeCacheEntry[], TimelineChartConfig>) {
  if (!dataset) return ''
  const metric =
    config.metric === 'totalSize'
      ? config.$t('package.stats.install_size')
      : config.$t('compare.dependencies')
  const withEvents = dataset.filter(d => d.events.length)
  const first = dataset[0]
  const last = dataset.at(-1)

  if (!first || !last) return ''

  const firstValue = config.metric === 'totalSize' ? first?.totalSize : first?.dependencyCount
  const lastValue = config.metric === 'totalSize' ? last?.totalSize : last?.dependencyCount
  const baseline = firstValue ?? 0
  const current = lastValue ?? baseline
  const overall_progress_percentage =
    baseline > 0 ? Math.round(((current - baseline) / baseline) * 100) : 0

  const version_events = withEvents
    .map(item =>
      config.$t('package.timeline.chart.copy_alt.version_events', {
        version: item.version,
        // eslint-disable-next-line @intlify/vue-i18n/no-dynamic-keys
        events: item.events.map(e => config.$t(e.text).toLocaleLowerCase()).join(', '),
      }),
    )
    .join('; ')

  const key_changes = !withEvents.length
    ? ''
    : config.$t('package.timeline.chart.copy_alt.key_changes', {
        version_events,
      })

  const altText = config.$t('package.timeline.chart.copy_alt.general_description', {
    metric: metric.toLocaleLowerCase(),
    package: config.packageName,
    first: first?.version ?? '',
    last: last?.version ?? '',
    first_value: config.numberFormatter(firstValue ?? 0),
    last_value: config.numberFormatter(lastValue ?? 0),
    overall_progress_percentage,
    key_changes,
    watermark: config.$t('package.trends.copy_alt.watermark'),
  })

  return altText
}

export async function copyAltTextForTimelineChart({
  dataset,
  config,
}: AltCopyArgs<EnrichedTimelineSizeCacheEntry[], TimelineChartConfig>) {
  const altText = createAltTextForTimelineChart({ dataset, config })
  await config.copy(altText)
}

// Used for TimelineChart.vue (dependency size stackbar chart)
export function createAltTextForTimelineStackbar({
  dataset,
  config,
}: AltCopyArgs<VueUiStackbarFormattedDatasetItem[], TimelineStackbarConfig>) {
  if (!dataset?.length) return ''

  const seriesLength = Math.max(config.versions.length, ...dataset.map(item => item.series.length))

  if (seriesLength === 0) return ''

  const firstIndex = 0
  const lastIndex = seriesLength - 1
  const firstVersion = config.versions[firstIndex] ?? String(firstIndex + 1)
  const lastVersion = config.versions[lastIndex] ?? String(lastIndex + 1)

  const firstTotal = getTimelineStackbarTotalAt(dataset, firstIndex)
  const lastTotal = getTimelineStackbarTotalAt(dataset, lastIndex)
  const baseline = firstTotal
  const current = lastTotal
  const overall_progress_percentage =
    baseline > 0 ? Math.round(((current - baseline) / baseline) * 100) : 0

  const segments: TimelineStackbarSegmentAnalysis[] = dataset
    .map(item => {
      const firstValue = item.series[firstIndex] ?? 0
      const lastValue = item.series[lastIndex] ?? 0
      const max = item.series.reduce(
        (currentMax, value, index) => {
          if (value > currentMax.value) {
            return { value, index }
          }

          return currentMax
        },
        { value: 0, index: 0 },
      )

      return {
        name: item.name,
        firstValue,
        lastValue,
        delta: lastValue - firstValue,
        lastShare: lastTotal > 0 ? lastValue / lastTotal : 0,
        maxValue: max.value,
        maxVersion: config.versions[max.index] ?? String(max.index + 1),
      }
    })
    .filter(segment => segment.firstValue > 0 || segment.lastValue > 0 || segment.maxValue > 0)

  const maxSegments = config.maxSegments ?? 5

  const topSegments = segments
    .filter(segment => segment.lastValue > 0)
    .toSorted((a, b) => b.lastValue - a.lastValue)
    .slice(0, maxSegments)

  const largestIncrease = segments
    .filter(segment => segment.delta > 0)
    .toSorted((a, b) => b.delta - a.delta)[0]

  const largestDecrease = segments
    .filter(segment => segment.delta < 0)
    .toSorted((a, b) => a.delta - b.delta)[0]

  const top_segments = topSegments
    .map(segment =>
      config.$t('package.timeline.chart.copy_alt.stackbar_segment_share', {
        segment: segment.name,
        value: config.numberFormatter(segment.lastValue),
        percentage: formatTimelineStackbarPercentage(config, segment.lastShare),
      }),
    )
    .join(', ')

  const key_changes = [
    topSegments.length
      ? config.$t('package.timeline.chart.copy_alt.stackbar_top_segments', {
          version: lastVersion,
          segments: top_segments,
        })
      : '',
    largestIncrease
      ? config.$t('package.timeline.chart.copy_alt.stackbar_largest_increase', {
          segment: largestIncrease.name,
          delta: config.numberFormatter(largestIncrease.delta),
        })
      : '',
    largestDecrease
      ? config.$t('package.timeline.chart.copy_alt.stackbar_largest_decrease', {
          segment: largestDecrease.name,
          delta: config.numberFormatter(Math.abs(largestDecrease.delta)),
        })
      : '',
  ]
    .filter(Boolean)
    .join(' ')

  const altText = config.$t('package.timeline.chart.copy_alt.general_description', {
    metric: config.$t('package.timeline.chart.dependency_size').toLocaleLowerCase(),
    package: config.packageName,
    first: firstVersion,
    last: lastVersion,
    first_value: config.numberFormatter(firstTotal),
    last_value: config.numberFormatter(lastTotal),
    overall_progress_percentage,
    key_changes,
    watermark: config.$t('package.trends.copy_alt.watermark_top'),
  })

  return altText
}

export async function copyAltTextForTimelineStackbar({
  dataset,
  config,
}: AltCopyArgs<VueUiStackbarFormattedDatasetItem[], TimelineStackbarConfig>) {
  const altText = createAltTextForTimelineStackbar({ dataset, config })
  await config.copy(altText)
}

// Used for DailyDownloadsHeatmap
export type DownloadsHeatmapAltConfig = {
  packageName: string
  dateRange: { from: string; to: string }
  weekStarts: string[]
  reportedDates: ReadonlySet<string>
  anomalousDates: ReadonlySet<string>
  locale: string
  copy: (text: string) => Promise<void>
  $t: TrendTranslateFunction
}

export function createAltTextFromDownloadsHeatmap({
  dataset,
  config,
}: AltCopyArgs<VueUiHeatmapDatasetItem[], DownloadsHeatmapAltConfig>): string {
  const { $t, locale } = config

  const numberFormatter = new Intl.NumberFormat(locale)
  const dateFormatter = new Intl.DateTimeFormat(locale, {
    dateStyle: 'long',
    timeZone: 'UTC',
  })
  const weekdayFormatter = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    timeZone: 'UTC',
  })
  const percentageFormatter = new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 1,
    signDisplay: 'exceptZero',
  })

  const date_range = $t('package.trends.downloads_heatmap.title', config.dateRange)
  const introduction = $t('package.trends.downloads_heatmap.copy_alt.introduction', {
    package_name: config.packageName,
    date_range,
  })

  const watermark = $t('package.trends.copy_alt.watermark')

  const days = dataset.flatMap((row, weekdayIndex) =>
    row.values.flatMap((value, weekIndex) => {
      const weekStart = config.weekStarts[weekIndex]
      if (!weekStart) return []

      const date = addDays(parseIsoDate(weekStart), weekdayIndex)
      const key = toIsoDate(date)

      if (
        !config.reportedDates.has(key) ||
        config.anomalousDates.has(key) ||
        typeof value !== 'number' ||
        !Number.isFinite(value) ||
        value <= 0
      ) {
        return []
      }

      return [{ date, value, weekdayIndex, weekIndex }]
    }),
  )

  if (!days.length) {
    return [introduction, $t('package.trends.downloads_heatmap.copy_alt.no_data'), watermark].join(
      ' ',
    )
  }
  const total = sum(days.map(day => day.value))
  const average = total / days.length
  const peak = days.reduce((highest, day) => (day.value > highest.value ? day : highest))
  const weekdayStats = Array.from({ length: 7 }, (_, index) => {
    const entries = days.filter(day => day.weekdayIndex === index)

    return {
      date: entries[0]?.date,
      average: entries.length ? sum(entries.map(day => day.value)) / entries.length : 0,
    }
  }).filter(day => day.date)

  const busiestWeekday = weekdayStats.reduce((busiest, day) =>
    day.average > busiest.average ? day : busiest,
  )
  const weekdays = days.filter(day => !isWeekend(day.date))
  const weekends = days.filter(day => isWeekend(day.date))
  const averageWeekday = weekdays.length ? sum(weekdays.map(day => day.value)) / weekdays.length : 0
  const averageWeekend = weekends.length ? sum(weekends.map(day => day.value)) / weekends.length : 0
  const completeWeeks = config.weekStarts.flatMap((_, weekIndex) => {
    const entries = days.filter(day => day.weekIndex === weekIndex)

    return entries.length === 7 ? [sum(entries.map(day => day.value))] : []
  })

  const firstWeek = completeWeeks[0]
  const lastWeek = completeWeeks.at(-1)

  const weekly_trend =
    firstWeek !== undefined && lastWeek !== undefined && completeWeeks.length > 1 && firstWeek > 0
      ? $t('package.trends.downloads_heatmap.copy_alt.weekly_trend', {
          change: percentageFormatter.format((lastWeek - firstWeek) / firstWeek),
          first: numberFormatter.format(firstWeek),
          last: numberFormatter.format(lastWeek),
        })
      : ''

  const excludedDays = config.weekStarts.length * dataset.length - days.length

  return [
    introduction,
    $t('package.trends.downloads_heatmap.copy_alt.summary', {
      total: numberFormatter.format(total),
      average: numberFormatter.format(Math.round(average)),
      days: numberFormatter.format(days.length),
    }),
    $t('package.trends.downloads_heatmap.copy_alt.peak', {
      date: dateFormatter.format(peak.date),
      downloads: numberFormatter.format(peak.value),
    }),
    busiestWeekday?.date
      ? $t('package.trends.downloads_heatmap.copy_alt.busiest_weekday', {
          weekday: weekdayFormatter.format(busiestWeekday.date),
          average: numberFormatter.format(Math.round(busiestWeekday.average)),
        })
      : '',
    weekdays.length && weekends.length
      ? $t('package.trends.downloads_heatmap.copy_alt.weekday_comparison', {
          weekdays: numberFormatter.format(Math.round(averageWeekday)),
          weekends: numberFormatter.format(Math.round(averageWeekend)),
        })
      : '',
    weekly_trend,
    excludedDays > 0
      ? $t(
          'package.trends.downloads_heatmap.copy_alt.excluded_days',
          {
            count: numberFormatter.format(excludedDays),
          },
          excludedDays,
        )
      : '',
    watermark,
  ]
    .filter(Boolean)
    .join(' ')
}

function isWeekend(date: Date): boolean {
  const day = date.getUTCDay()
  return day === 0 || day === 6
}

export async function copyAltTextFromDownloadsHeatmap({
  dataset,
  config,
}: AltCopyArgs<VueUiHeatmapDatasetItem[], DownloadsHeatmapAltConfig>) {
  const altText = createAltTextFromDownloadsHeatmap({ dataset, config })
  await config.copy(altText)
}

export function sanitise(value: string) {
  return value
    .replace(/^@/, '')
    .replace(/[\\/:"*?<>|]/g, '-')
    .replace(/\//g, '-')
}

// Create multi-line labels for long names
export function insertLineBreaks(text: string, maxCharactersPerLine = 24) {
  if (typeof text !== 'string') {
    return ''
  }

  if (!Number.isInteger(maxCharactersPerLine) || maxCharactersPerLine <= 0) {
    return text
  }

  const tokens = text.match(/\S+|\s+/g) || []
  const lines: string[] = []
  let currentLine = ''

  const pushLine = () => {
    const trimmedLine = currentLine.trim()

    if (trimmedLine.length) {
      lines.push(trimmedLine)
    }

    currentLine = ''
  }

  for (const token of tokens) {
    if (/^\s+$/.test(token)) {
      if (currentLine.length && !currentLine.endsWith(' ')) {
        currentLine += ' '
      }
      continue
    }

    if (token.length > maxCharactersPerLine) {
      pushLine()

      for (let index = 0; index < token.length; index += maxCharactersPerLine) {
        lines.push(token.slice(index, index + maxCharactersPerLine))
      }
      continue
    }

    const candidate = currentLine.length ? `${currentLine}${token}` : token

    if (candidate.length <= maxCharactersPerLine) {
      currentLine = candidate
    } else {
      pushLine()
      currentLine = token
    }
  }

  pushLine()

  return lines.join('\n')
}

export function applyEllipsis(text: string, maxLength = 45) {
  if (typeof text !== 'string') {
    return ''
  }
  if (!Number.isInteger(maxLength) || maxLength <= 0) {
    return text
  }
  if (text.length <= maxLength) {
    return text
  }
  return text.slice(0, maxLength) + '...'
}

/**
 * Constants shared among chart components using seeded patterns with the <VueUiPatternSeed> component.
 * Important: `disambiguator` can be any number, and is used to cycle through different pattern sets. Its
 * value was chosen for the diversity of its motifs.
 */
export const CHART_PATTERN_CONFIG = {
  disambiguator: 1,
  minSize: 16,
  maxSize: 24,
}

/**
 * Chart annotator slots
 */

export type AnnotatorSlotName =
  | 'annotator-action-close'
  | 'annotator-action-color'
  | 'annotator-action-draw'
  | 'annotator-action-undo'
  | 'annotator-action-redo'
  | 'annotator-action-delete'
  | 'annotator-action-select-multiple'
  | 'annotator-action-group'
  | 'annotator-action-ungroup'
  | 'optionAnnotator'

export const CHART_ANNOTATOR_SLOTS = [
  'annotator-action-close',
  'annotator-action-color',
  'annotator-action-draw',
  'annotator-action-undo',
  'annotator-action-redo',
  'annotator-action-delete',
  'annotator-action-select-multiple',
  'annotator-action-group',
  'annotator-action-ungroup',
  'optionAnnotator',
] as const satisfies readonly AnnotatorSlotName[]

const annotatorDrawIcons = {
  arrow: 'i-lucide:move-up-right',
  text: 'i-lucide:type',
  line: 'i-lucide:pen-line',
  draw: 'i-lucide:line-squiggle',
} as const

function getSlotProp<T extends string | boolean>(props: unknown, key: string): T | undefined {
  if (!props || typeof props !== 'object' || !(key in props)) return undefined

  return (props as Record<string, T>)[key]
}

export function getAnnotatorIcon(slotName: AnnotatorSlotName, props?: unknown) {
  switch (slotName) {
    case 'annotator-action-close':
      return 'i-lucide:x'
    case 'annotator-action-color':
      return 'i-lucide:palette'
    case 'annotator-action-draw': {
      const mode = getSlotProp<keyof typeof annotatorDrawIcons>(props, 'mode')
      return mode ? annotatorDrawIcons[mode] : null
    }
    case 'annotator-action-undo':
      return 'i-lucide:undo-2'
    case 'annotator-action-redo':
      return 'i-lucide:redo-2'
    case 'annotator-action-delete':
      return 'i-lucide:trash'
    case 'annotator-action-select-multiple':
      return getSlotProp<boolean>(props, 'isSelecting')
        ? 'i-lucide:square-dashed-mouse-pointer'
        : 'i-lucide:square-mouse-pointer'
    case 'annotator-action-group':
      return 'i-lucide:group'
    case 'annotator-action-ungroup':
      return 'i-lucide:ungroup'
    case 'optionAnnotator':
      return getSlotProp<boolean>(props, 'isAnnotator') ? 'i-lucide:pen-off' : 'i-lucide:pen'
  }
}

export function getAnnotatorStyle(slotName: AnnotatorSlotName, props?: unknown) {
  return {
    color: slotName === 'annotator-action-color' ? getSlotProp<string>(props, 'color') : undefined,
    pointerEvents:
      slotName === 'annotator-action-color' || slotName === 'annotator-action-draw'
        ? undefined
        : ('none' as const),
  }
}

// Timeline
export interface StackbarTooltipPoint {
  id: string
  name: string
  color: string
  size: number
  /** Signed size change vs the previous version's bar (0 when unchanged) */
  delta: number
  /** Present in the previous bar but gone in this one */
  removed: boolean
}

export type TimelinePlotItem = {
  x: number
  y: number
  value?: number
}

export type TimelineMarkerItem = TimelinePlotItem & {
  key: string
  offsetY?: number
}

export const E18E_GRADIENT_COLORS = [
  'oklch(73.76% 0.130 47.72)',
  'oklch(85.35% 0.132 88.65)',
  'oklch(81.56% 0.145 116.12)',
  'oklch(71.29% 0.132 136.26)',
]
