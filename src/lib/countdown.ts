import type { AppData, CalEvent, Task } from './types'
import { addDays, fromISO } from './date'
import { isOff } from './status'

export interface CountItem {
  key: string
  kind: 'exam' | 'event' | 'task'
  title: string
  date: string
  time?: string
  days: number
  /** Eklendiği günden bugüne geçen sürenin oranı (0–1); ilerleme çubuğu için */
  progress: number
  ref: unknown
}

const dayDiff = (a: string, b: string) => Math.round((fromISO(b).getTime() - fromISO(a).getTime()) / 864e5)

/** Görev geri sayımda mı? Açıkça seçilmişse o; değilse önemli ya da en az 3 gün sonrası tarihli görevler */
export function taskCounts(t: Task, today: string): boolean {
  if (t.done || !t.due || t.due < today) return false
  if (t.countdown !== undefined) return t.countdown
  return !!t.starred || t.due >= addDays(today, 3)
}

/** Etkinlik geri sayımda mı? Açıkça seçilmişse o; değilse tekrarlanmayan kişisel etkinlikler (120 gün içinde) */
export function eventCounts(e: CalEvent, today: string): boolean {
  if (e.date < today || isOff(e)) return false
  if (e.countdown !== undefined) return e.countdown
  return e.kind === 'diger' && !e.seriesId && e.date <= addDays(today, 120)
}

/** Ana sayfadaki geri sayım: sınavlar, projeler (tarihli görevler) ve tek seferlik etkinlikler, en yakından */
export function countdownItems(d: AppData, today: string, limit = 6): CountItem[] {
  const out: CountItem[] = []
  const prog = (created: number, date: string) => {
    const total = fromISO(date).getTime() - created
    return total <= 0 ? 1 : Math.min(1, Math.max(0, (Date.now() - created) / total))
  }
  for (const x of d.exams) if (x.date >= today) out.push({ key: 'x' + x.id, kind: 'exam', title: x.title, date: x.date, time: x.start, days: dayDiff(today, x.date), progress: prog(x.createdAt, x.date), ref: x })
  for (const t of d.tasks) if (taskCounts(t, today)) out.push({ key: 't' + t.id, kind: 'task', title: t.title, date: t.due!, days: dayDiff(today, t.due!), progress: prog(t.createdAt, t.due!), ref: t })
  for (const e of d.events) if (eventCounts(e, today)) out.push({ key: 'e' + e.id, kind: 'event', title: e.title, date: e.date, time: e.start, days: dayDiff(today, e.date), progress: prog(e.createdAt ?? Date.now(), e.date), ref: e })
  return out.sort((a, b) => (a.date + (a.time ?? '')).localeCompare(b.date + (b.time ?? ''))).slice(0, limit)
}
