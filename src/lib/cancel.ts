import type { AppData, CalEvent } from './types'
import { isOff } from './status'
import { lessonName } from './store'

/** İptal nedenleri (iptal edilen derste seçilir) */
export const CANCEL_REASONS = ['Öğrenci gelmedi', 'Öğrenci erteledi', 'Hastalık', 'Tatil / bayram', 'Ben iptal ettim', 'Kurum iptal etti', 'Diğer'] as const

export interface CancelRow {
  key: string
  name: string
  color?: string
  total: number
  /** Toplam ders (iptaller dahil) — iptal oranı için */
  lessons: number
  byReason: Record<string, number>
}

/** Verilen tarih aralığında öğrenci / sınıf başına iptaller ve nedenleri */
export function cancelStats(d: AppData, from: string, to: string): { rows: CancelRow[]; byReason: Record<string, number>; total: number } {
  const rows = new Map<string, CancelRow>()
  const byReason: Record<string, number> = {}
  let total = 0
  const keyOf = (e: CalEvent) => (e.studentId ? 's:' + e.studentId : e.groupCode ? 'g:' + e.groupCode : '')
  for (const e of d.events) {
    if (e.kind === 'diger' || e.date < from || e.date > to) continue
    const k = keyOf(e)
    if (!k) continue
    const r = rows.get(k) ?? { key: k, name: lessonName(d, e).split(' · ')[0], color: e.studentId ? d.students.find((s) => s.id === e.studentId)?.color : d.groups[e.groupCode!]?.color, total: 0, lessons: 0, byReason: {} }
    r.lessons++
    if (isOff(e)) {
      const why = e.cancelReason || 'Belirtilmedi'
      r.total++
      r.byReason[why] = (r.byReason[why] ?? 0) + 1
      byReason[why] = (byReason[why] ?? 0) + 1
      total++
    }
    rows.set(k, r)
  }
  return { rows: [...rows.values()].filter((r) => r.total > 0).sort((a, b) => b.total - a.total), byReason, total }
}
