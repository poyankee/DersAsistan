import type { AppData } from './types'
import { addDays, nowHM, todayISO } from './date'
import { SADE_ACCENT, activeScene, sceneSetting } from './scenes'
import { accentOf } from './accent'
import { pendingLogs } from './lessonLog'
import { payReminders } from './reminders'
import { upcomingBills } from './bills'
import { countdownItems } from './countdown'
import { eventColor, subSuffix } from './store'

/** hsl → #rrggbb (widget renkleri için) */
function hslHex(h: number, s: number, l: number): string {
  const k = (n: number) => (n + h / 30) % 12
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100)
  const f = (n: number) => Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))).toString(16).padStart(2, '0')
  return `#${f(0)}${f(8)}${f(4)}`
}

/** Ana ekran widget'ı için küçük özet: önümüzdeki 14 günün etkinlikleri (başlık, alt satır, renk), ana renk, bugünün görevleri */
/** Ana ekran widget'larının okuduğu veri (Android'de kayıtla birlikte saklanır) */
export function widgetPayload(d: AppData): string {
  const from = todayISO()
  const to = addDays(from, 14)
  const items = d.events
    .filter((e) => e.date >= from && e.date <= to)
    .map((e) => {
      const g = e.groupCode ? d.groups[e.groupCode] : undefined
      const cat = e.categoryId ? d.categories.find((c) => c.id === e.categoryId)?.name : undefined
      let title = e.title
      let sub = cat ?? 'Etkinlik'
      if (e.kind === 'kurum' && e.groupCode) {
        title = (g?.name || e.groupCode) + subSuffix(e, g?.name || e.groupCode)
        sub = (g?.name ? e.groupCode + ' · ' : '') + 'Kurum' + (e.hours && e.hours > 1 ? ` · ${e.hours} saat` : '')
      } else if (e.kind === 'ozel') {
        title = d.students.find((s) => s.id === e.studentId)?.name ?? e.title
        sub = 'Özel ders'
      }
      if (e.status === 'cancelled') sub = 'İptal'
      return { id: e.id, date: e.date, start: e.start, end: e.end, status: e.status, title, sub, color: eventColor(d, e) }
    })
  const tasks = d.tasks
    .filter((t) => !t.done && (!t.due || t.due <= from))
    .sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999'))
    .map((t) => ({ id: t.id, title: t.title, late: !!t.due && t.due < from }))
  // v3: temanın renkleri, hatırlatmalar ve geri sayım (diğer widget'lar için)
  const sc = activeScene(d.settings.scene, from)
  const a = sc ?? (sceneSetting(d.settings.scene) === 'sade' ? SADE_ACCENT : accentOf(d.settings.accent))
  const theme = { a: hslHex(a.h, Math.min(70, a.s + 8), a.l), a2: hslHex(a.h2, Math.min(70, a.s + 8), Math.max(20, a.l - 10)), soft: hslHex(a.h, 45, 94) }
  const now = nowHM()
  const lateTasks = d.tasks.filter((t) => !t.done && t.due && t.due < from)
  const remind = {
    book: pendingLogs(d, from, now, 7).length,
    pay: payReminders(d, from).length,
    late: lateTasks.length,
    lateTitle: lateTasks[0]?.title ?? '',
    today: d.tasks.filter((t) => !t.done && t.due === from).length,
    bills: upcomingBills(d, from, 3).length,
  }
  const countdown = countdownItems(d, from, 3).map((c) => ({ title: c.title, date: c.date, kind: c.kind }))
  return JSON.stringify({ v: 3, accent: d.settings.accent ?? 'mor', theme, items, tasks: tasks.slice(0, 5), taskCount: tasks.length, remind, countdown })
}
