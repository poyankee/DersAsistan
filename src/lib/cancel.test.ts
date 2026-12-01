import { describe, expect, it } from 'vitest'
import { cancelStats } from './cancel'
import { emptyData } from './schema'
import type { CalEvent } from './types'

const ev = (id: string, date: string, status: CalEvent['status'], reason?: string): CalEvent =>
  ({ id, date, start: '10:00', end: '11:00', kind: 'ozel', studentId: 's1', status, title: 'Gül', cancelReason: reason, createdAt: 1 }) as CalEvent

describe('iptal istatistiği', () => {
  it('öğrenci başına iptal sayısı, oranı ve nedenleri', () => {
    const d = { ...emptyData(), students: [{ id: 's1', name: 'Gül', fee: 1, color: '#000', active: true, createdAt: 1 }], events: [ev('a', '2026-11-02', 'cancelled', 'Hastalık'), ev('b', '2026-11-09', 'cancelled'), ev('c', '2026-11-16', 'planned'), ev('d', '2026-11-23', 'planned'), ev('e', '2026-10-01', 'cancelled', 'Tatil / bayram')] } as never
    const s = cancelStats(d, '2026-11-01', '2026-11-30')
    expect(s.total).toBe(2)
    expect(s.rows[0]).toMatchObject({ name: 'Gül', total: 2, lessons: 4, byReason: { Hastalık: 1, Belirtilmedi: 1 } })
  })
})
