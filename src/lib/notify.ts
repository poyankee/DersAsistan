import type { AppData, NotifySettings } from './types'
import { addDays, fromISO, toMinutes, todayISO } from './date'
import { eventTitle, lessonName } from './store'
import { isOff } from './status'
import { countdownItems } from './countdown'
import { studentFinance } from './finance'
import { isNative } from './native'
import { money } from './util'
import { billsForMonth } from './bills'

export const DEFAULT_NOTIFY: NotifySettings = { enabled: false, before: 15, after: true, payments: true, tasks: true, exams: true, billDays: 1, morning: '07:30' }

export function notifySettings(d: AppData): NotifySettings {
  return { ...DEFAULT_NOTIFY, ...(d.settings.notify ?? {}) }
}

interface Planned {
  id: number
  at: Date
  title: string
  body: string
  extra: { type: string; id?: string }
}

function hashId(s: string): number {
  let h = 7
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0
  return Math.abs(h) % 2_000_000_000
}

function at(date: string, hm: string, plusMin = 0): Date {
  const d = fromISO(date)
  const m = toMinutes(hm) + plusMin
  d.setHours(Math.floor(m / 60), m % 60, 0, 0)
  return d
}

/** Önümüzdeki 7 gün için gönderilecek bildirimleri hesaplar (test edilebilir, saf fonksiyon) */
export function planNotifications(d: AppData, now = new Date()): Planned[] {
  const o = notifySettings(d)
  if (!o.enabled) return []
  const today = todayISO()
  const until = addDays(today, 7)
  const out: Planned[] = []
  for (const e of d.events) {
    if (e.date < today || e.date > until || e.status !== 'planned') continue
    const title = eventTitle(d, e)
    if (o.before > 0) {
      out.push({ id: hashId('b' + e.id + e.date + e.start), at: at(e.date, e.start, -o.before), title: `${o.before} dk sonra: ${title}`, body: `${e.start}–${e.end}`, extra: { type: 'event', id: e.id } })
    }
  }
  if (o.payments) {
    for (const s of d.students) {
      const f = studentFinance(d, s, today)
      const due = f.payNote?.due
      if (!due || due < today || due > until) continue
      out.push({ id: hashId('p' + s.id + due), at: at(due, '09:00'), title: `Ödeme günü: ${s.name}`, body: `${money(Math.round(f.debt), d.settings.currency)} ödeme bekleniyor`, extra: { type: 'student', id: s.id } })
    }
  }
  const billDays = o.billDays ?? 1
  if (billDays >= 0) {
    // Bu ay ve gelecek ayın ödenmemiş kalemleri; ödendi işaretlenince bildirim kendiliğinden kalkar
    const months = [today.slice(0, 7), addDays(today.slice(0, 7) + '-28', 7).slice(0, 7)]
    for (const m of months) {
      for (const r of billsForMonth(d, m, today)) {
        if (r.state === 'paid' || r.due < today) continue
        const left = r.bill.amount ? r.bill.amount - r.paid : 0
        const amount = left > 0 ? ` · ${money(Math.round(left), d.settings.currency)}` : ''
        const remind = addDays(r.due, -billDays)
        if (remind >= today && remind <= until && billDays > 0) {
          out.push({ id: hashId('bl' + r.bill.id + r.due), at: at(remind, '09:00'), title: `${billDays === 1 ? 'Yarın' : billDays + ' gün sonra'} son gün: ${r.bill.name}`, body: `Son ödeme ${r.due.split('-').reverse().join('.')}${amount}`, extra: { type: 'bills' } })
        }
        if (r.due <= until) {
          out.push({ id: hashId('bd' + r.bill.id + r.due), at: at(r.due, '09:00'), title: `Bugün son gün: ${r.bill.name}`, body: `Ödendiyse uygulamada işaretleyin${amount}`, extra: { type: 'bills' } })
        }
      }
    }
  }
  // Sabah özeti: günün dersleri, görevleri, sınavları ve yaklaşan teslimler tek bildirimde
  if (o.morning) {
    for (let i = 0; i <= 7; i++) {
      const day = addDays(today, i)
      const text = morningSummary(d, day)
      if (text) out.push({ id: hashId('m' + day), at: at(day, o.morning), title: text.title, body: text.body, extra: { type: 'today' } })
    }
  }
  if (o.tasks && !o.morning) {
    for (const t of d.tasks) {
      if (t.done || !t.due || t.due < today || t.due > until) continue
      out.push({ id: hashId('t' + t.id + t.due), at: at(t.due, '08:30'), title: 'Bugünkü görev', body: t.title, extra: { type: 'today' } })
    }
  }
  if (o.exams) {
    for (const x of d.exams) {
      const dayBefore = addDays(x.date, -1)
      if (dayBefore < today || dayBefore > until) continue
      out.push({ id: hashId('x' + x.id + x.date), at: at(dayBefore, '19:00'), title: `Yarın sınav: ${x.title}`, body: x.note ?? (x.start ? `Saat ${x.start}` : ''), extra: { type: 'today' } })
    }
  }
  return out
    .filter((p) => p.at.getTime() > now.getTime() + 30_000)
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, 60)
}

/** Bir günün sabah özeti; söylenecek bir şey yoksa null */
export function morningSummary(d: AppData, day: string): { title: string; body: string } | null {
  const lessons = d.events.filter((e) => e.date === day && e.kind !== 'diger' && !isOff(e)).sort((a, b) => a.start.localeCompare(b.start))
  const personal = d.events.filter((e) => e.date === day && e.kind === 'diger' && !isOff(e))
  const tasks = d.tasks.filter((t) => !t.done && t.due === day)
  const exams = d.exams.filter((x) => x.date === day)
  const soon = countdownItems(d, day, 5).filter((c) => c.days > 0 && c.days <= 3)
  if (!lessons.length && !personal.length && !tasks.length && !exams.length && !soon.length) return null
  const title = lessons.length ? `Günaydın! Bugün ${lessons.length} ders` : personal.length ? `Günaydın! Bugün ${personal.length} etkinlik` : 'Günaydın!'
  const parts: string[] = []
  if (lessons.length) parts.push(`İlk ders ${lessons[0].start} · ${lessonName(d, lessons[0])}`)
  if (exams.length) parts.push(exams.length === 1 ? `Sınav: ${exams[0].title}` : `${exams.length} sınav`)
  if (tasks.length) parts.push(tasks.length === 1 ? `Görev: ${tasks[0].title}` : `${tasks.length} görev bugün bitmeli`)
  for (const c of soon.slice(0, 2)) parts.push(`${c.title}: ${c.days} gün kaldı`)
  return { title, body: parts.join(' · ') }
}

let lastSig = ''

/** Bildirimleri yeniden planlar (yalnızca Android uygulamasında) */
export async function syncNotifications(d: AppData) {
  if (!isNative) return
  const list = planNotifications(d)
  const sig = JSON.stringify(list.map((p) => [p.id, p.at.getTime(), p.title]))
  if (sig === lastSig) return
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    const perm = await LocalNotifications.checkPermissions()
    const pending = await LocalNotifications.getPending()
    if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) })
    lastSig = sig
    if (perm.display !== 'granted' || !list.length) return
    await LocalNotifications.schedule({
      notifications: list.map((p) => ({
        id: p.id,
        title: p.title,
        body: p.body,
        schedule: { at: p.at, allowWhileIdle: true },
        extra: p.extra,
        smallIcon: 'ic_stat_notify',
        iconColor: '#4F46E5',
      })),
    })
  } catch (e) {
    console.warn('Bildirimler planlanamadı', e)
  }
}

/** Bildirim izni ister; verilirse true */
export async function requestNotifyPermission(): Promise<boolean> {
  if (!isNative) return false
  const { LocalNotifications } = await import('@capacitor/local-notifications')
  const r = await LocalNotifications.requestPermissions()
  return r.display === 'granted'
}

/** Ayarlar ekranından deneme bildirimi */
export async function testNotification() {
  if (!isNative) return false
  const { LocalNotifications } = await import('@capacitor/local-notifications')
  await LocalNotifications.schedule({ notifications: [{ id: 99, title: 'Ders Asistanı', body: 'Bildirimler çalışıyor 👍', schedule: { at: new Date(Date.now() + 3000) }, smallIcon: 'ic_stat_notify', iconColor: '#4F46E5' }] })
  return true
}
