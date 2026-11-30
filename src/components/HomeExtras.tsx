/* Ana sayfanın ek kartları: görevler, ay takvimi, notlar, yaklaşanlar */
import { useEffect, useMemo, useState } from 'react'
import { CalendarDays, Check, ChevronLeft, ChevronRight, FileText, Lightbulb, Plus } from 'lucide-react'
import type { OpenEvent } from '../App'
import type { Memo, Task } from '../lib/types'
import { deleteMemo, eventColor, saveMemo, saveTask, useData, lessonName } from '../lib/store'
import { TR_DAYS_SHORT, addDays, addMonths, formatDMY, fromISO, monthLabel, startOfMonth, startOfWeek, todayISO } from '../lib/date'
import { upcomingBills } from '../lib/bills'
import { isOff } from '../lib/status'
import { showToast } from '../lib/toast'
import { uid } from '../lib/util'
import { sortTasks } from './TasksPage'
import { newTask } from './TaskExamForms'
import Modal from './Modal'

/** "Bugün", "Yarın" ya da "17 Ara Per" */
export const dayWord = (iso: string, today: string) => (iso === today ? 'Bugün' : iso === addDays(today, 1) ? 'Yarın' : `${fromISO(iso).getDate()} ${monthLabel(iso).split(' ')[0].slice(0, 3)} ${TR_DAYS_SHORT[(fromISO(iso).getDay() + 6) % 7]}`)

/* ---------------- Görevlerim ---------------- */

export function TasksBox({ openTask, goTasks }: { openTask: (t: Task) => void; goTasks: () => void }) {
  const data = useData()
  const today = todayISO()
  const open = sortTasks(data.tasks.filter((t) => !t.done), 'tarih')
  const doneToday = data.tasks.filter((t) => t.done && t.doneAt === today).slice(0, 2)
  const list = [...doneToday, ...open].slice(0, 5)
  const [title, setTitle] = useState('')
  const add = () => {
    if (!title.trim()) return
    saveTask(newTask({ title: title.trim(), due: today }))
    setTitle('')
  }
  const toggle = (t: Task) => {
    const before = { ...t }
    saveTask({ ...t, done: !t.done, doneAt: !t.done ? today : undefined })
    if (!t.done) showToast(`Tamamlandı: ${t.title}`, [{ label: 'Geri al', run: () => saveTask(before) }])
  }
  return (
    <section className="hcard">
      <div className="hcard-head">
        <h3><Check size={20} /> Görevlerim</h3>
        <button className="link-head muted" onClick={goTasks}>{open.length} açık görev</button>
      </div>
      <div className="home-task-add">
        <Plus size={16} />
        <input value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} placeholder="Bugün için görev ekle…" aria-label="Bugün için görev ekle" />
        {title.trim() && <button className="btn small primary" onClick={add}>Ekle</button>}
      </div>
      {list.length === 0 ? <p className="muted small">Açık görev yok.</p> : (
        <ul className="home-tasks">
          {list.map((t) => (
            <li key={t.id} className={t.done ? 'done' : ''}>
              <button className={'task-check' + (t.done ? ' on' : '')} onClick={() => toggle(t)} aria-label={t.done ? 'Geri aç' : 'Tamamla'}><Check size={14} /></button>
              <button className="ht-text" onClick={() => openTask(t)}>
                <span>{t.title}</span>
                {t.due && !t.done && <small className={t.due < today ? 'warn-text' : 'muted'}>{dayWord(t.due, today)}{t.due < today ? ' · gecikti' : ''}</small>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/* ---------------- Mini ay takvimi ---------------- */

export function MiniMonth({ day, onPick, onOpen }: { day: string; onPick: (d: string) => void; onOpen: (d: string) => void }) {
  const data = useData()
  const today = todayISO()
  const [month, setMonth] = useState(startOfMonth(day))
  useEffect(() => setMonth(startOfMonth(day)), [day])
  const first = startOfWeek(month)
  const cells = Array.from({ length: 42 }, (_, i) => addDays(first, i))
  const rows = cells[35].slice(0, 7) !== month.slice(0, 7) ? cells.slice(0, 35) : cells
  const busy = useMemo(() => new Set(data.events.filter((e) => !isOff(e)).map((e) => e.date)), [data.events])
  return (
    <section className="hcard mini-month">
      <div className="hcard-head">
        <h3>{monthLabel(month)}</h3>
        <span>
          <button className="icon-btn" onClick={() => setMonth(addMonths(month, -1))} aria-label="Önceki ay"><ChevronLeft size={18} /></button>
          <button className="icon-btn" onClick={() => setMonth(addMonths(month, 1))} aria-label="Sonraki ay"><ChevronRight size={18} /></button>
        </span>
      </div>
      <div className="mm-grid">
        {TR_DAYS_SHORT.map((d) => <span key={d} className="mm-h">{d}</span>)}
        {rows.map((d) => (
          <button
            key={d}
            className={'mm-d' + (d.slice(0, 7) !== month.slice(0, 7) ? ' other' : '') + (d === today ? ' today' : '') + (d === day ? ' sel' : '')}
            onClick={() => onPick(d)}
            onDoubleClick={() => onOpen(d)}
            aria-label={formatDMY(d)}
          >
            {fromISO(d).getDate()}
            {busy.has(d) && <i />}
          </button>
        ))}
      </div>
    </section>
  )
}

/* ---------------- Notlarım ---------------- */

export function MemosBox({ onOpen }: { onOpen: (m: Memo) => void }) {
  const data = useData()
  const list = [...data.memos].sort((a, b) => (b.updatedAt ?? b.createdAt) - (a.updatedAt ?? a.createdAt))
  return (
    <section className="hcard">
      <div className="hcard-head">
        <h3><FileText size={20} /> Notlarım</h3>
        <button className="icon-btn" onClick={() => onOpen({ id: uid(), text: '', createdAt: Date.now() })} aria-label="Not ekle"><Plus size={20} /></button>
      </div>
      {list.length === 0 ? (
        <button className="memo empty" onClick={() => onOpen({ id: uid(), text: '', createdAt: Date.now() })}><Lightbulb size={18} /> <span>Aklına geleni buraya not et (ör. "8-H için örnek sorular hazırlanacak").</span></button>
      ) : (
        <div className="memo-list">
          {list.slice(0, 3).map((m) => (
            <button key={m.id} className="memo" onClick={() => onOpen(m)}>
              <Lightbulb size={18} />
              <span>
                <span className="memo-text">{m.text}</span>
                <small>{formatDMY(new Date(m.updatedAt ?? m.createdAt).toLocaleDateString('sv'))}</small>
              </span>
            </button>
          ))}
          {list.length > 3 && <small className="muted">+{list.length - 3} not daha</small>}
        </div>
      )}
    </section>
  )
}

export function MemoEditor({ memo, onClose }: { memo: Memo; onClose: () => void }) {
  const data = useData()
  const [text, setText] = useState(memo.text)
  const isNew = !data.memos.some((m) => m.id === memo.id)
  const save = () => {
    if (!text.trim()) return onClose()
    saveMemo({ ...memo, text: text.trim(), updatedAt: isNew ? undefined : Date.now() })
    onClose()
  }
  return (
    <Modal
      title={isNew ? 'Yeni not' : 'Not'}
      onClose={onClose}
      footer={
        <>
          {!isNew && (
            <button
              className="btn danger"
              onClick={() => {
                const before = { ...memo }
                deleteMemo(memo.id)
                showToast('Not silindi', [{ label: 'Geri al', run: () => saveMemo(before) }])
                onClose()
              }}
            >
              Sil
            </button>
          )}
          <div className="spacer" />
          <button className="btn" onClick={onClose}>Vazgeç</button>
          <button className="btn primary" disabled={!text.trim()} onClick={save}>Kaydet</button>
        </>
      }
    >
      <textarea className="memo-input" rows={5} autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="ör. 478-K0821 – türev konu tekrarı için örnek sorular hazırlanacak" />
    </Modal>
  )
}

/* ---------------- Yaklaşanlar ---------------- */

export function UpcomingBox({ openEvent, goBills, openTask }: { openEvent: OpenEvent; goBills: () => void; openTask: (t: Task) => void }) {
  const data = useData()
  const today = todayISO()
  type Up = { key: string; date: string; time?: string; title: string; color: string; run: () => void }
  const items: Up[] = []
  const tomorrow = addDays(today, 1)
  for (const e of data.events) {
    if (e.date < tomorrow || e.date > addDays(today, 14) || isOff(e)) continue
    items.push({ key: e.id, date: e.date, time: e.start, title: lessonName(data, e, true), color: eventColor(data, e), run: () => openEvent(e) })
  }
  for (const x of data.exams) {
    if (x.date < today || x.date > addDays(today, 30)) continue
    items.push({ key: x.id, date: x.date, time: x.start, title: `📝 ${x.title}`, color: '#dc2626', run: () => undefined })
  }
  for (const r of upcomingBills(data, today, 10)) items.push({ key: 'b' + r.bill.id + r.due, date: r.due, title: `🧾 ${r.bill.name} son gün`, color: r.bill.color, run: goBills })
  for (const t of data.tasks) {
    if (t.done || !t.due || t.due < tomorrow || t.due > addDays(today, 14)) continue
    items.push({ key: t.id, date: t.due, title: `☑ ${t.title}`, color: 'var(--primary)', run: () => openTask(t) })
  }
  // Aynı günün kurum dersleri çok olursa listeyi doldurmasın: önce farklı günler
  const sorted = items.sort((a, b) => (a.date + (a.time ?? '99')).localeCompare(b.date + (b.time ?? '99')))
  const shown: Up[] = []
  const perDay = new Map<string, number>()
  for (const it of sorted) {
    const n = perDay.get(it.date) ?? 0
    if (n >= 2) continue
    perDay.set(it.date, n + 1)
    shown.push(it)
    if (shown.length >= 5) break
  }
  return (
    <section className="hcard">
      <div className="hcard-head">
        <h3><CalendarDays size={20} /> Yaklaşanlar</h3>
      </div>
      {shown.length === 0 ? <p className="muted small">Önümüzdeki günlerde bir şey yok.</p> : (
        <ul className="upcoming">
          {shown.map((it) => (
            <li key={it.key}>
              <button onClick={it.run}>
                <i style={{ background: it.color }} />
                <span className="grow">
                  <b>{it.title}</b>
                  <small>{dayWord(it.date, today)}{it.time ? `, ${it.time}` : ''}</small>
                </span>
                <ChevronRight size={18} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
