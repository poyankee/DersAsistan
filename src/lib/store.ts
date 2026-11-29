import { useSyncExternalStore } from 'react'
import type { AppData, Bill, BillPayment, Book, CalEvent, ClassNote, Exam, Group, Holiday, Memo, Payment, Student, StudentNote, Task, TrashItem, TrashKind } from './types'
import { PALETTE, colorFor, uid } from './util'
import type { Category } from './types'
import { isNative } from './native'
import { dropLegacy, flush, persistNative, persistWebSnapshot, readCandidates, readSnapshots, setLegacyLocalKey } from './persist'
import { DEFAULT_CATEGORIES, emptyData, parseData } from './schema'
import { addDays, nowHM, todayISO } from './date'
import { showToast } from './toast'
import { activeScene } from './scenes'
import { accentOf } from './accent'
import { pendingLogs } from './lessonLog'
import { payReminders } from './reminders'
import { upcomingBills } from './bills'
import { countdownItems } from './countdown'

/** hsl → #rrggbb (widget renkleri için) */
function hslHex(h: number, s: number, l: number): string {
  const k = (n: number) => (n + h / 30) % 12
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100)
  const f = (n: number) => Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))).toString(16).padStart(2, '0')
  return `#${f(0)}${f(8)}${f(4)}`
}

const KEY = 'ders-asistan-v1'

export { emptyData, DEFAULT_CATEGORIES }

/** Yedek dosyası gibi dış kaynaklı veriyi doğrulayıp güncel şemaya getirir */
export function normalize(d: unknown): AppData {
  return parseData(d).data
}

/** Açılışta kullanıcıya gösterilecek bilgi (bozuk kayıt ayıklandı, sağlam kopyaya dönüldü vb.) */
let loadNotice: string | null = null
export function takeLoadNotice(): string | null {
  const n = loadNotice
  loadNotice = null
  return n
}

function tryParse(raw: string | null): AppData | null {
  if (!raw) return null
  try {
    const { data, report } = parseData(JSON.parse(raw))
    if (report.dropped) loadNotice = `${report.dropped} bozuk kayıt ayıklandı.`
    return data
  } catch (e) {
    console.error('Veri okunamadı', e)
    return null
  }
}

let hadCorruptLocal = false
function loadLocal(): AppData {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(KEY)
  } catch {
    /* erişilemedi */
  }
  const d = tryParse(raw)
  if (!d && raw) hadCorruptLocal = true
  return d ?? emptyData()
}

let state: AppData = typeof localStorage !== 'undefined' ? loadLocal() : emptyData()
const listeners = new Set<() => void>()

function ensureGroups(d: AppData): AppData {
  let groups = d.groups
  for (const e of d.events) {
    if (e.groupCode && !groups[e.groupCode]) {
      // Henüz kullanılmayan ilk rengi seç, böylece sınıflar birbirinden ayırt edilir
      const used = new Set(Object.values(groups).map((g) => g.color))
      const color = PALETTE.find((c) => !used.has(c)) ?? colorFor(e.groupCode)
      groups = { ...groups, [e.groupCode]: { code: e.groupCode, color } }
    }
  }
  return groups === d.groups ? d : { ...d, groups }
}

/** Ana ekran widget'ı için küçük özet: önümüzdeki 14 günün etkinlikleri (başlık, alt satır, renk), ana renk, bugünün görevleri */
function widgetPayload(d: AppData): string {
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
      return { date: e.date, start: e.start, end: e.end, status: e.status, title, sub, color: eventColor(d, e) }
    })
  const tasks = d.tasks
    .filter((t) => !t.done && (!t.due || t.due <= from))
    .sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999'))
    .map((t) => ({ title: t.title, late: !!t.due && t.due < from }))
  // v3: temanın renkleri, hatırlatmalar ve geri sayım (diğer widget'lar için)
  const sc = activeScene(d.settings.scene, from)
  const a = sc ?? accentOf(d.settings.accent)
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

let ready = false

function writeAll() {
  // Android: asıl kayıt dosyalardadır; yalnızca değişen koleksiyonlar yazılır (tüm veri her seferinde metne çevrilmez)
  if (isNative) {
    const snapshot = state
    if (ready) persistNative(snapshot, () => widgetPayload(snapshot), todayISO())
    return
  }
  const json = JSON.stringify(state)
  try {
    localStorage.setItem(KEY, json)
  } catch (e) {
    alert('Veri kaydedilemedi! Tarayıcı deposu dolu olabilir. Lütfen yedek alın.')
    console.error(e)
  }
  if (ready) persistWebSnapshot(json, todayISO())
}

/* ---------- Geri alma geçmişi ----------
 * Her değişiklikte önceki ve sonraki hâl saklanır (veri paylaşımlı olduğu için ucuzdur).
 * Art arda hızlı değişiklikler (yazma, sürükleme) tek adım sayılır. Geri alınca yalnızca o
 * adımda değişen ve sonradan başka yerden (ör. eşitleme) değiştirilmemiş bölümler eski hâline döner.
 */
interface UndoStep { before: AppData; after: AppData; at: number; keys: Set<keyof AppData> }
const undoStack: UndoStep[] = []
const UNDO_MAX = 40
const UNDO_MERGE_MS = 1200
const UNDO_SKIP: (keyof AppData)[] = ['savedAt', 'version', 'trash']

export function setData(updater: (d: AppData) => AppData, opts: { history?: boolean } = {}) {
  const before = state
  state = { ...ensureGroups(updater(state)), savedAt: Date.now() }
  if (opts.history !== false && ready) {
    const now = Date.now()
    const last = undoStack[undoStack.length - 1]
    const keys = new Set((Object.keys(state) as (keyof AppData)[]).filter((k) => !UNDO_SKIP.includes(k) && state[k] !== before[k]))
    // Yalnızca aynı bölümlerdeki hızlı değişiklikler birleştirilir (yazma, sürükleme); ilgisiz bir değişiklik ayrı adımdır
    // Aynı işlemdeki art arda kayıtlar (ör. öğrenci + dersleri) her zaman tek adımdır
    const sameAction = now - last?.at < 250
    if (last && last.after === before && (sameAction || (now - last.at < UNDO_MERGE_MS && [...keys].every((k) => last.keys.has(k))))) {
      last.after = state
      last.at = now
      keys.forEach((k) => last.keys.add(k))
    } else if (keys.size) {
      undoStack.push({ before, after: state, at: now, keys })
      if (undoStack.length > UNDO_MAX) undoStack.shift()
    }
  }
  writeAll()
  listeners.forEach((l) => l())
}

/** Geri alınabilecek bir adım var mı */
export function canUndo(): boolean {
  return undoStack.length > 0
}

/** Son değişikliği geri alır. Geri alındıysa true döner. */
export function undoLast(): boolean {
  const step = undoStack.pop()
  if (!step) return false
  const patch: Partial<AppData> = {}
  let changed = false
  for (const k of Object.keys(step.after) as (keyof AppData)[]) {
    if (UNDO_SKIP.includes(k) || step.before[k] === step.after[k]) continue
    // Sonradan başka bir değişiklik bu bölümü değiştirdiyse dokunma
    if (state[k] !== step.after[k]) continue
    ;(patch as Record<string, unknown>)[k] = step.before[k]
    changed = true
  }
  if (!changed) return undoLast()
  setData((d) => ({ ...d, ...patch }), { history: false })
  return true
}

/** Kaydetme sonrası "Geri al" düğmeli kısa bildirim */
export function savedToast(message: string) {
  showToast(message, [{ label: 'Geri al', run: () => void undoLast() }], 6000)
}

/**
 * Açılış: kayıtlı tüm kopyalar okunur, sağlam ve en yeni olan seçilir.
 * Hiçbiri sağlam değilse günlük sağlam kopyalara dönülür.
 */
export async function initStore() {
  setLegacyLocalKey(KEY)
  try {
    const candidates = await readCandidates(KEY)
    let best: AppData | null = state.savedAt || state.events.length || state.students.length ? state : null
    let corrupt = hadCorruptLocal
    let hadLegacy = false
    for (const c of candidates) {
      if (c.source === 'eski-kayit') hadLegacy = true
      const d = tryParse(c.raw)
      if (!d) {
        if (c.source !== 'gecici') corrupt = true
        continue
      }
      if (!best || (d.savedAt ?? 0) > (best.savedAt ?? 0)) best = d
    }
    if (!best && corrupt) {
      for (const snap of await readSnapshots()) {
        const d = tryParse(snap.raw)
        if (d) {
          best = d
          loadNotice = `Kayıtlı veri okunamadı; ${snap.name} tarihli sağlam kopya yüklendi.`
          break
        }
      }
      if (!best) loadNotice = 'Kayıtlı veri okunamadı ve sağlam kopya bulunamadı. Yedeğiniz varsa Ayarlar → Yedekten geri yükle ile yükleyin.'
    }
    if (best && best !== state) {
      state = best
      listeners.forEach((l) => l())
    }
    ready = true
    if (best) {
      writeAll()
      await flush()
      if (hadLegacy) await dropLegacy(KEY)
    }
  } catch (e) {
    console.error('Açılışta veri yüklenemedi', e)
  } finally {
    ready = true
  }
}

/** Açılıştaki veri yükleme tamamlandı mı */
export function isReady(): boolean {
  return ready
}

/** Veri değişikliklerini dinle (eşitleme için) */
export function subscribe(cb: () => void): () => void {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

export function getData(): AppData {
  return state
}

export function useData(): AppData {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => state,
  )
}

// ---- İşlemler ----

export function saveEvents(evs: CalEvent[]) {
  setData((d) => {
    const map = new Map(d.events.map((e) => [e.id, e]))
    for (const ev of evs) map.set(ev.id, { ...ev, updatedAt: Date.now() })
    return { ...d, events: Array.from(map.values()) }
  })
}

export function deleteEvents(ids: string[], opts: { trash?: boolean } = {}) {
  const set = new Set(ids)
  setData((d) => {
    const removed = d.events.filter((e) => set.has(e.id))
    if (!removed.length) return d
    const keys = removed.flatMap((e) => e.importKeys ?? [])
    const next = {
      ...d,
      events: d.events.filter((e) => !set.has(e.id)),
      ignoredImportKeys: keys.length ? Array.from(new Set([...d.ignoredImportKeys, ...keys])) : d.ignoredImportKeys,
    }
    if (opts.trash === false) return next
    const label = removed.length === 1 ? `${eventTitle(d, removed[0])} · ${removed[0].date.split('-').reverse().join('.')} ${removed[0].start}` : `${removed.length} ders (${eventTitle(d, removed[0])})`
    return toTrash(next, 'event', label, { events: removed })
  })
}

export function saveGroup(g: Group) {
  setData((d) => ({ ...d, groups: { ...d.groups, [g.code]: g } }))
}

export function saveStudent(s: Student) {
  setData((d) => {
    const exists = d.students.some((x) => x.id === s.id)
    return { ...d, students: exists ? d.students.map((x) => (x.id === s.id ? s : x)) : [...d.students, s] }
  })
}

export function deleteStudent(id: string) {
  setData((d) => {
    const st = d.students.find((s) => s.id === id)
    if (!st) return d
    const payload = {
      students: [st],
      events: d.events.filter((e) => e.studentId === id),
      payments: d.payments.filter((p) => p.studentId === id),
      notes: d.notes.filter((n) => n.studentId === id),
      books: d.books.filter((b) => b.studentId === id),
    }
    return toTrash(
      {
        ...d,
        students: d.students.filter((s) => s.id !== id),
        payments: d.payments.filter((p) => p.studentId !== id),
        books: d.books.filter((b) => b.studentId !== id),
        notes: d.notes.filter((n) => n.studentId !== id),
        events: d.events.filter((e) => e.studentId !== id),
      },
      'student',
      `${st.name} (öğrenci, ${payload.events.length} ders, ${payload.payments.length} ödeme)`,
      payload,
    )
  })
}

export function savePayment(p: Payment) {
  setData((d) => {
    const exists = d.payments.some((x) => x.id === p.id)
    return { ...d, payments: exists ? d.payments.map((x) => (x.id === p.id ? p : x)) : [...d.payments, p] }
  })
}

export function deletePayment(id: string) {
  setData((d) => {
    const p = d.payments.find((x) => x.id === id)
    if (!p) return d
    const st = d.students.find((x) => x.id === p.studentId)
    return toTrash({ ...d, payments: d.payments.filter((x) => x.id !== id) }, 'payment', `${p.amount} ${d.settings.currency} ödeme · ${st?.name ?? ''} · ${p.date.split('-').reverse().join('.')}`, { payments: [p] })
  })
}

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  return list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item]
}

export function saveBook(b: Book) {
  setData((d) => ({ ...d, books: upsert(d.books, b) }))
}

export function deleteBook(id: string) {
  setData((d) => {
    const b = d.books.find((x) => x.id === id)
    if (!b) return d
    return toTrash(
      {
        ...d,
        books: d.books.filter((x) => x.id !== id),
        events: d.events.map((e) => (e.bookId === id ? { ...e, bookId: undefined } : e)),
        notes: d.notes.map((n) => (n.bookId === id ? { ...n, bookId: undefined } : n)),
      },
      'book',
      `Kitap: ${b.title}`,
      { books: [b] },
    )
  })
}

export function saveNote(n: StudentNote) {
  setData((d) => ({ ...d, notes: upsert(d.notes, n) }))
}

export function deleteNote(id: string, opts: { trash?: boolean } = {}) {
  setData((d) => {
    const n = d.notes.find((x) => x.id === id)
    if (!n) return d
    const next = { ...d, notes: d.notes.filter((x) => x.id !== id) }
    return opts.trash === false ? next : toTrash(next, 'note', `Not: ${n.text.slice(0, 40)}`, { notes: [n] })
  })
}

export function saveHoliday(h: Holiday) {
  setData((d) => ({ ...d, holidays: upsert(d.holidays, h) }))
}

export function deleteHoliday(id: string) {
  setData((d) => ({ ...d, holidays: d.holidays.filter((h) => h.id !== id) }))
}

// ---- Görevler, sınavlar, sınıf notları ----

export function saveCategory(c: Category) {
  setData((d) => ({ ...d, categories: upsert(d.categories, c) }))
}

export function deleteCategory(id: string) {
  setData((d) => ({ ...d, categories: d.categories.filter((c) => c.id !== id), tasks: d.tasks.map((t) => (t.categoryId === id ? { ...t, categoryId: undefined } : t)), events: d.events.map((e) => (e.categoryId === id ? { ...e, categoryId: undefined } : e)) }))
}

export function saveTask(t: Task) {
  setData((d) => ({ ...d, tasks: upsert(d.tasks, t) }))
}

export function deleteTask(id: string) {
  setData((d) => {
    const t = d.tasks.find((x) => x.id === id)
    if (!t) return d
    return toTrash({ ...d, tasks: d.tasks.filter((x) => x.id !== id) }, 'task', `Görev: ${t.title}`, { tasks: [t] })
  })
}

export function saveExam(x: Exam) {
  setData((d) => ({ ...d, exams: upsert(d.exams, x) }))
}

export function deleteExam(id: string) {
  setData((d) => {
    const x = d.exams.find((e) => e.id === id)
    if (!x) return d
    return toTrash({ ...d, exams: d.exams.filter((e) => e.id !== id) }, 'exam', `Sınav: ${x.title} · ${x.date.split('-').reverse().join('.')}`, { exams: [x] })
  })
}

export function saveClassNote(n: ClassNote) {
  setData((d) => ({ ...d, classNotes: upsert(d.classNotes, n) }))
}

export function deleteClassNote(id: string) {
  setData((d) => {
    const n = d.classNotes.find((x) => x.id === id)
    if (!n) return d
    return toTrash({ ...d, classNotes: d.classNotes.filter((x) => x.id !== id) }, 'classNote', `Sınıf notu: ${n.text.slice(0, 40)}`, { classNotes: [n] })
  })
}

// ---- Kişisel muhasebe ----

export function saveBill(b: Bill) {
  setData((d) => ({ ...d, bills: upsert(d.bills, b) }))
}

export function deleteBill(id: string) {
  setData((d) => {
    const b = d.bills.find((x) => x.id === id)
    if (!b) return d
    const pays = d.billPayments.filter((p) => p.billId === id)
    return toTrash({ ...d, bills: d.bills.filter((x) => x.id !== id), billPayments: d.billPayments.filter((p) => p.billId !== id) }, 'bill', `Ödeme kalemi: ${b.name} (${pays.length} ödeme)`, { bills: [b], billPayments: pays })
  })
}

export function saveBillPayment(p: BillPayment) {
  setData((d) => ({ ...d, billPayments: upsert(d.billPayments, p) }))
}

export function deleteBillPayment(id: string) {
  setData((d) => ({ ...d, billPayments: d.billPayments.filter((p) => p.id !== id) }))
}

// ---- Çöp kutusu ----

function toTrash(d: AppData, kind: TrashKind, label: string, payload: TrashItem['payload']): AppData {
  const item: TrashItem = { id: uid(), kind, label, deletedAt: Date.now(), payload }
  return { ...d, trash: [item, ...d.trash].slice(0, 300) }
}

type Restorable = 'events' | 'students' | 'payments' | 'notes' | 'books' | 'tasks' | 'exams' | 'classNotes' | 'bills' | 'billPayments'

/** Silinen kaydı geri getirir */
export function restoreTrash(id: string) {
  setData((d) => {
    const item = d.trash.find((t) => t.id === id)
    if (!item) return d
    const next: AppData = { ...d, trash: d.trash.filter((t) => t.id !== id) }
    for (const key of Object.keys(item.payload) as Restorable[]) {
      const list = item.payload[key] as { id: string }[] | undefined
      if (!list?.length) continue
      let cur = next[key] as { id: string }[]
      for (const x of list) cur = upsert(cur, x)
      ;(next as unknown as Record<string, unknown>)[key] = cur
    }
    // Geri gelen kurum derslerinin anahtarları artık "silinmiş" sayılmaz
    const keys = new Set((item.payload.events ?? []).flatMap((e) => e.importKeys ?? []))
    if (keys.size) next.ignoredImportKeys = d.ignoredImportKeys.filter((k) => !keys.has(k))
    return next
  })
}

export function emptyTrash() {
  setData((d) => ({ ...d, trash: [] }))
}

export function newStudent(): Student {
  return { id: uid(), name: '', fee: 0, color: '#33b679', active: true, payWhen: 'ders', createdAt: Date.now() }
}

// ---- Hesaplamalar ----

export function eventColor(d: AppData, e: CalEvent): string {
  if (e.kind === 'kurum' && e.groupCode) return d.groups[e.groupCode]?.color ?? colorFor(e.groupCode)
  if (e.kind === 'kurum') return e.sub === 'deneme' ? '#d81b60' : '#0288d1'
  if (e.kind === 'ozel' && e.studentId) return d.students.find((s) => s.id === e.studentId)?.color ?? '#33b679'
  if (e.categoryId) return d.categories.find((c) => c.id === e.categoryId)?.color ?? '#616161'
  return '#616161'
}

export const SUB_LABEL: Record<NonNullable<CalEvent['sub']>, string> = { etut: 'Etüt', deneme: 'Deneme sınavı' }

/** Kurum etkinliği etüt/deneme ise başlığa eklenecek ek (" · Etüt") */
/** Etüt / deneme eki; sınıfın adı zaten bunu içeriyorsa (ör. "Etüt") tekrar yazılmaz */
export const subSuffix = (e: CalEvent, name = '') =>
  e.kind === 'kurum' && e.sub && !name.toLocaleLowerCase('tr').includes(SUB_LABEL[e.sub].split(' ')[0].toLocaleLowerCase('tr')) ? ` · ${SUB_LABEL[e.sub]}` : ''

export function eventTitle(d: AppData, e: CalEvent): string {
  if (e.kind === 'kurum' && e.groupCode) {
    const name = d.groups[e.groupCode]?.name
    return (name ? `${name} (${e.groupCode})` : e.groupCode) + subSuffix(e, name || e.groupCode)
  }
  if (e.kind === 'ozel' && e.studentId) {
    const s = d.students.find((x) => x.id === e.studentId)
    return s ? `Özel: ${s.name}` : e.title
  }
  return e.title || '(Başlıksız)'
}

export function saveMemo(m: Memo) {
  setData((d) => ({ ...d, memos: upsert(d.memos, m) }))
}

export function deleteMemo(id: string) {
  setData((d) => ({ ...d, memos: d.memos.filter((m) => m.id !== id) }))
}
