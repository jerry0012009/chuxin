import type { ScaleDistributionRecord } from '@/types'

export function uniqueScaleRecords(records: ScaleDistributionRecord[]) {
  return [...new Map(records.map((record) => [record.id, record])).values()]
}

export function latestScaleReports(records: ScaleDistributionRecord[], limit = 3) {
  const sorted = uniqueScaleRecords(records)
    .filter(({ status, calc_status }) => status === 'completed' && calc_status === 'done')
    .sort((a, b) => Date.parse(b.completed_at || b.sent_at) - Date.parse(a.completed_at || a.sent_at))
  const seen = new Set<string>()
  return sorted.filter((record) => {
    const survey = record.survey_id || record.survey?.id || record.survey_code || record.id
    if (seen.has(survey)) return false
    seen.add(survey)
    return true
  }).slice(0, limit)
}
