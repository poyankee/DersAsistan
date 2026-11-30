import { tap } from '../lib/a11y'
import { BulkFeeModal, PayNoteForm, PaymentForm, StudentForm, suggestedAmount } from './StudentForms'
import { takeIntent } from '../lib/intents'
import PageArt from './PageArt'
import { useMemo, useState } from 'react'
import { happened } from '../lib/status'
import { Percent, Search, UserPlus } from 'lucide-react'
import type { OpenEvent } from '../App'
import type { CalEvent, Payment, Student } from '../lib/types'
import { newStudent, useData } from '../lib/store'
import { studentFinance } from '../lib/finance'
import { formatDMY, formatDMYDay, todayISO } from '../lib/date'
import { GRADES, gradeLabel, money, uid } from '../lib/util'
import Modal from './Modal'
import StudentProfile from './StudentProfile'

type Sort = 'ad' | 'borc' | 'son'

export default function StudentsPage({ openEvent, selected, onSelect, payPick, onPayPickDone }: {
  openEvent: OpenEvent
  selected: string | null
  onSelect: (id: string | null) => void
  payPick?: boolean
  onPayPickDone?: () => void
}) {
  const data = useData()
  const today = todayISO()
  const [editing, setEditing] = useState<Student | null>(() => (takeIntent('new-student') ? newStudent() : null))
  const [paying, setPaying] = useState<Payment | null>(null)
  const [noteFor, setNoteFor] = useState<Student | null>(null)
  const [showInactive, setShowInactive] = useState(false)
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<Sort>('ad')
  const [bulkFee, setBulkFee] = useState(false)
  const [grade, setGrade] = useState<string>('')
  // Sınıf süzgeci: yalnızca öğrencilerde kullanılan sınıflar, sıralı
  const grades = useMemo(() => {
    const set = new Set(data.students.filter((s) => (showInactive || s.active) && s.grade).map((s) => s.grade!))
    const order = (g: string) => (GRADES.includes(g) ? GRADES.indexOf(g) : 100)
    return [...set].sort((a, b) => order(a) - order(b) || a.localeCompare(b, 'tr'))
  }, [data.students, showInactive])
  const cur = data.settings.currency

  const rows = useMemo(() => {
    const ql = q.trim().toLocaleLowerCase('tr')
    const last = new Map<string, string>()
    for (const e of data.events) if (e.studentId && happened(e) && (last.get(e.studentId) ?? '') < e.date) last.set(e.studentId, e.date)
    return data.students
      .filter((s) => showInactive || s.active)
      .filter((s) => !grade || (grade === '-' ? !s.grade : s.grade === grade))
      .filter((s) => !ql || [s.name, s.parentName, s.notes, gradeLabel(s.grade)].some((x) => x?.toLocaleLowerCase('tr').includes(ql)))
      .map((s) => ({ s, f: studentFinance(data, s, today), last: last.get(s.id) ?? '' }))
      .sort((a, b) =>
        sort === 'borc' ? b.f.overdue - a.f.overdue || b.f.debt - a.f.debt
        : sort === 'son' ? b.last.localeCompare(a.last)
        : a.s.name.localeCompare(b.s.name, 'tr'),
      )
  }, [data, showInactive, q, sort, today, grade])

  const nextLesson = useMemo(() => {
    const m = new Map<string, CalEvent>()
    for (const e of data.events) {
      if (!e.studentId || e.status !== 'planned' || e.date < today) continue
      const cur = m.get(e.studentId)
      if (!cur || e.date + e.start < cur.date + cur.start) m.set(e.studentId, e)
    }
    return m
  }, [data.events, today])
  const lastTopic = useMemo(() => {
    const m = new Map<string, CalEvent>()
    for (const e of data.events) {
      if (!e.studentId || !e.topic) continue
      const cur = m.get(e.studentId)
      if (!cur || e.date + e.start > cur.date + cur.start) m.set(e.studentId, e)
    }
    return m
  }, [data.events])
  const detailStudent = data.students.find((s) => s.id === selected)
  const pay = (s: Student) => setPaying({ id: uid(), studentId: s.id, date: today, amount: suggestedAmount(s, studentFinance(data, s, today)) })

  const modals = (
    <>
      {editing && <StudentForm initial={editing} onClose={() => setEditing(null)} onDeleted={() => onSelect(null)} />}
      {paying && <PaymentForm initial={paying} onClose={() => setPaying(null)} />}
      {noteFor && <PayNoteForm student={noteFor} onClose={() => setNoteFor(null)} />}
      {bulkFee && <BulkFeeModal onClose={() => setBulkFee(false)} />}
      {payPick && (
        <Modal title="Kimden ödeme alındı?" onClose={() => onPayPickDone?.()}>
          <ul className="debtors">
            {data.students
              .filter((s) => s.active)
              .map((s) => ({ s, f: studentFinance(data, s, today) }))
              .sort((a, b) => b.f.debt - a.f.debt || a.s.name.localeCompare(b.s.name, 'tr'))
              .map(({ s, f }) => (
                <li key={s.id}>
                  <button onClick={() => { onPayPickDone?.(); pay(s) }}>
                    <i className="avatar sm" style={{ background: s.color }}>{s.name.slice(0, 1).toLocaleUpperCase('tr')}</i>
                    <span className="grow">{s.name}</span>
                    {f.debt > 0 ? <b className={f.overdue ? 'warn-text' : 'muted'}>{money(Math.round(f.debt), cur)}</b> : <span className="muted small">borç yok</span>}
                  </button>
                </li>
              ))}
          </ul>
        </Modal>
      )}
    </>
  )

  const list = (
    <>
      {data.students.length > 0 && (
        <div className="filters list-tools">
          <label className="search-box"><Search size={16} /><input className="search" placeholder="Öğrenci ara…" value={q} onChange={(e) => setQ(e.target.value)} /></label>
          <div className="seg small inline-seg">
            <button className={sort === 'ad' ? 'active' : ''} onClick={() => setSort('ad')}>A–Z</button>
            <button className={sort === 'borc' ? 'active' : ''} onClick={() => setSort('borc')}>Borç</button>
            <button className={sort === 'son' ? 'active' : ''} onClick={() => setSort('son')}>Son ders</button>
          </div>
          <label className="check"><input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} /> Pasifler</label>
        </div>
      )}
      {grades.length > 0 && (
        <div className="chips grade-filter" role="group" aria-label="Sınıfa göre süz">
          <button className={'chip' + (!grade ? ' sel' : '')} onClick={() => setGrade('')}>Tümü</button>
          {grades.map((g) => (
            <button key={g} className={'chip' + (grade === g ? ' sel' : '')} onClick={() => setGrade(grade === g ? '' : g)}>
              {gradeLabel(g)} <span className="muted">{data.students.filter((s) => (showInactive || s.active) && s.grade === g).length}</span>
            </button>
          ))}
          {data.students.some((s) => (showInactive || s.active) && !s.grade) && <button className={'chip' + (grade === '-' ? ' sel' : '')} onClick={() => setGrade(grade === '-' ? '' : '-')}>Sınıfı yok</button>}
        </div>
      )}
      {data.students.length === 0 ? (
        <div className="empty-hint">
          <p>Henüz öğrenci eklemediniz. Öğrenci ekleyip ders ücretini girin; ders yapıldıkça ücret hesabına yazılır, ödeme aldıkça düşer.</p>
        </div>
      ) : rows.length === 0 ? (
        <p className="muted pad">{q ? `"${q}" ile eşleşen öğrenci yok.` : 'Bu süzgece uyan öğrenci yok.'}</p>
      ) : (
        <div className="cards">
          {rows.map(({ s, f }) => {
            const next = nextLesson.get(s.id)
            const last = lastTopic.get(s.id)
            return (
              <div key={s.id} className={'card student' + (s.active ? '' : ' inactive') + (s.id === selected ? ' selected' : '')} {...tap(() => onSelect(s.id))}>
                <div className="card-top">
                  <i className="avatar" style={{ background: s.color }}>{s.name.slice(0, 1).toLocaleUpperCase('tr')}</i>
                  <div className="grow">
                    <b>{s.name}{f.debt > 0 && <i className={'pay-flag' + (f.overdue > 0 ? ' late' : '')} title="Ödeme bekliyor" />}{s.grade && <em className="grade-tag">{gradeLabel(s.grade)}</em>}</b>
                    <div className="muted small">{next ? `Sıradaki: ${formatDMYDay(next.date)} ${next.start}` : 'Planlı ders yok'}</div>
                  </div>
                </div>
                {last && <div className="small card-last"><span className="muted">{formatDMY(last.date)}:</span> {last.topic}</div>}
              </div>
            )
          })}
        </div>
      )}
    </>
  )

  if (detailStudent) {
    return (
      <div className="split">
        <aside className="split-list">
          <div className="split-list-head">
            <h3>Öğrenciler</h3>
            <button className="icon-btn" onClick={() => setEditing(newStudent())} aria-label="Öğrenci ekle"><UserPlus size={18} /></button>
          </div>
          {list}
        </aside>
        <div className="split-detail">
          <StudentProfile
            student={detailStudent}
            onBack={() => onSelect(null)}
            onEdit={() => setEditing(detailStudent)}
            onPay={() => pay(detailStudent)}
            onPayNote={() => setNoteFor(detailStudent)}
            onEditPayment={(p) => setPaying(p)}
            openEvent={openEvent}
          />
        </div>
        {modals}
      </div>
    )
  }

  return (
    <div className="page">
      <div className="page-head art-head"><PageArt />
        <h2>Özel ders öğrencileri</h2>
        <div className="spacer" />
        {data.students.length > 0 && <button className="btn" onClick={() => setBulkFee(true)}><Percent size={16} /> Ücret güncelle</button>}
        <button className="btn primary" onClick={() => setEditing(newStudent())}><UserPlus size={16} /> Öğrenci ekle</button>
      </div>
      {list}
      {modals}
    </div>
  )
}

/** Ödeme alırken önerilen tutar */

export { PayNoteForm, PaymentForm, StudentForm, suggestedAmount } from './StudentForms'
