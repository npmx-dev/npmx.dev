import type { OsvSeverityLevel } from '#shared/types/dependency-analysis'

export function useSeverityLabels() {
  const { t } = useI18n()

  return computed<Record<OsvSeverityLevel, string>>(() => ({
    critical: t('package.vulnerabilities.severity.critical'),
    high: t('package.vulnerabilities.severity.high'),
    moderate: t('package.vulnerabilities.severity.moderate'),
    low: t('package.vulnerabilities.severity.low'),
    unknown: t('package.vulnerabilities.severity.unknown'),
  }))
}
