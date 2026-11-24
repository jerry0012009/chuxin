import { describe, expect, it } from 'vitest'
import { latestScaleReports, uniqueScaleRecords } from '@/lib/scale-record-summary'
import type { ScaleDistributionRecord } from '@/types'

const report = (id: string, surveyId: string, completedAt: string): ScaleDistributionRecord => ({
  id,
  survey_id: surveyId,
  survey_title: 'Same display title',
  user_id: 'preview-user',
  assessment_category: 'scale',
  status: 'completed',
  calc_status: 'done',
  sent_at: completedAt,
  completed_at: completedAt,
  warning_level: 'none',
})

describe('scale record summaries', () => {
  const morning = report('morning', 'gad7', '2026-11-23T07:51:25.282')
  const afternoon = report('afternoon', 'gad7', '2026-11-23T13:20:31.28')
  const anotherScale = report('other', 'another-scale', '2026-11-22T12:00:00')

  it('keeps distinct attempts in history, removing only repeated record IDs', () => {
    expect(uniqueScaleRecords([morning, afternoon, afternoon, anotherScale])).toEqual([morning, afternoon, anotherScale])
  })

  it('takes the latest available report per survey before applying the summary limit', () => {
    const pending = { ...report('pending', 'gad7', '2026-11-24T14:00:00'), status: 'in_progress' as const }
    const calculating = { ...report('calculating', 'gad7', '2026-11-24T15:00:00'), calc_status: 'none' as const }
    expect(latestScaleReports([morning, pending, calculating, afternoon, afternoon, anotherScale], 2)).toEqual([afternoon, anotherScale])
  })
})
