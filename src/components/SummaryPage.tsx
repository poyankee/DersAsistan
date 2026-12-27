import { useMemo, useState } from 'react'
import PageArt from './PageArt'
import { happened, isOff } from '../lib/status'
import { School, Users } from 'lucide-react'
import { eventTitle, useData } from '../lib/store'
import FinanceKpis from './FinanceKpis'
import { payNoteText, studentFinance } from '../lib/finance'
import IncomePanel from './IncomePanel'
import { CancelReport, CashReport, CostReport, StudentReport } from './Reports'
import { addMonths, formatDMY, monthLabel, startOfMonth, todayISO } from '../lib/date'
import { money } from '../lib/util'

type STab = 'dersler' | 'para' | 'maliyet'

/** Raporlar iki yerde: Öğrenciler → Rapor (dersler, iptaller, aylık özet) ve Para → Rapor (gelir–gider, maliyet) */
export default function SummaryPage({ mode }: { mode: 'dersler' | 'para' }) {
  const [tab, setTab] = useState<STab>(mode === 'dersler' ? 'dersler' : 'para')
  if (mode === 'dersler')
    return (
      <div className="page">
        <div className="page-head art-head"><PageArt /><h2>Ders raporu</h2></div>
        <StudentReport />
        <h3 className="report-sep">İptaller</h3>
        <CancelReport />
        <h3 className="report-sep">Aylık özet</h3>
        <MonthlySummary />
      </div>
    )
  const T: [STab, string][] = [['para', 'Gelir – gider'], ['maliyet', 'Maliyet']]
  return (
    <div className="para-report">
      <div className="seg tabs-seg sub-seg">
        {T.map(([k, l]) => <button key={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {tab === 'para' && (
        <>
          <CashReport />
          <h3 className="report-sep">Özel ders geliri (son 12 ay)</h3>
          <IncomePanel />
        </>
      )}
      {tab === 'maliyet' && <CostReport />}
    </div>
  )
}

function MonthlySummary() {
  const data = useData()
  const [month, setMonth] = useState(startOfMonth(todayISO()))
  const cur = data.settings.currency
  const ym = month.slice(0, 7)

  const s = useMemo(() => {
    const evs = data.events.filter((e) => e.date.slice(0, 7) === ym)
    const kurum = evs.filter((e) => e.kind === 'kurum')
    const h = (e: (typeof evs)[number]) => e.hours ?? 1
    const kurumTotal = kurum.filter((e) => !isOff(e)).reduce((a, e) => a + h(e), 0)
    const kurumDone = kurum.filter((e) => happened(e)).reduce((a, e) => a + h(e), 0)
    const kurumCancelled = kurum.filter(isOff).reduce((a, e) => a + h(e), 0)
    const byGroup = new Map<string, { hours: number; done: number; title: string }>()
    for (const e of kurum) {
      if (isOff(e)) continue
      const g = byGroup.get(e.groupCode!) ?? { hours: 0, done: 0, title: eventTitle(data, e) }
      g.hours += h(e)
      if (happened(e)) g.done += h(e)
      byGroup.set(e.groupCode!, g)
    }
    const ozel = evs.filter((e) => e.kind === 'ozel')
    const ozelDone = ozel.filter((e) => happened(e))
    const ozelPlanned = ozel.filter((e) => e.status === 'planned')
    const earned = ozelDone.reduce((a, e) => a + (e.fee ?? 0), 0)
    const expected = earned + ozelPlanned.reduce((a, e) => a + (e.fee ?? 0), 0)
    const received = data.payments.filter((p) => p.date.slice(0, 7) === ym).reduce((a, p) => a + p.amount, 0)
    const byStudent = data.students
      .map((st) => {
        const l = ozelDone.filter((e) => e.studentId === st.id)
        return { st, lessons: l.length, earned: l.reduce((a, e) => a + (e.fee ?? 0), 0), paid: data.payments.filter((p) => p.studentId === st.id && p.date.slice(0, 7) === ym).reduce((a, p) => a + p.amount, 0) }
      })
      .filter((x) => x.lessons || x.paid)
    return { kurumTotal, kurumDone, kurumCancelled, byGroup, ozelDone: ozelDone.length, ozelPlanned: ozelPlanned.length, earned, expected, received, byStudent }
  }, [data, ym])


  return (
    <div>
      <div className="page-head">
        <div className="spacer" />
        <span className="month-nav">
          <button className="icon-btn" onClick={() => setMonth(addMonths(month, -1))} aria-label="Önceki ay">‹</button>
          <span>{monthLabel(month)}</span>
          <button className="icon-btn" onClick={() => setMonth(addMonths(month, 1))} aria-label="Sonraki ay">›</button>
        </span>
      </div>

      <h3 className="section row-title"><School size={19} /> Kurum</h3>
      <div className="kpis">
        <div className="kpi"><span>Toplam ders saati</span><b>{s.kurumTotal}</b></div>
        <div className="kpi"><span>Girilen (geçmiş)</span><b>{s.kurumDone}</b></div>
        <div className="kpi"><span>İptal / ertelenen</span><b>{s.kurumCancelled}</b></div>
      </div>
      {s.byGroup.size > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Sınıf</th><th>Planlanan saat</th><th>Girilen saat</th></tr></thead>
            <tbody>
              {Array.from(s.byGroup.entries()).sort().map(([code, g]) => (
                <tr key={code}><td>{g.title}</td><td>{g.hours}</td><td>{g.done}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h3 className="section row-title"><Users size={19} /> Özel ders</h3>
      <div className="kpis">
        <div className="kpi"><span>Yapılan ders</span><b>{s.ozelDone}</b></div>
        <div className="kpi"><span>Kazanılan</span><b>{money(s.earned, cur)}</b></div>
        <div className="kpi"><span>Bu ay tahsil edilen</span><b>{money(s.received, cur)}</b></div>
        <div className="kpi"><span>Ay sonu beklenen</span><b>{money(s.expected, cur)}</b><small className="muted">{s.ozelPlanned} planlı ders dahil</small></div>
      </div>
      {s.byStudent.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Öğrenci</th><th>Ders</th><th>Ücret</th><th>Ödenen (bu ay)</th></tr></thead>
            <tbody>
              {s.byStudent.map(({ st, lessons, earned, paid }) => (
                <tr key={st.id}><td>{st.name}</td><td>{lessons}</td><td>{money(earned, cur)}</td><td>{money(paid, cur)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

/** Alacaklar: toplam/gecikmiş + öğrenci bazında liste */
export function Receivables({ openStudent }: { openStudent: (id: string) => void }) {
  const data = useData()
  const today = todayISO()
  const cur = data.settings.currency
  const rows = data.students
    .map((s) => ({ s, f: studentFinance(data, s, today) }))
    .filter(({ f }) => f.debt > 0 || f.credit > 0)
    .sort((a, b) => b.f.overdue - a.f.overdue || b.f.debt - a.f.debt)
  return (
    <>
      <FinanceKpis />
      {rows.length === 0 ? <p className="muted">Alacak yok.</p> : (
        <ul className="debtors surface">
          {rows.map(({ s, f }) => (
            <li key={s.id}>
              <button onClick={() => openStudent(s.id)}>
                <i className="avatar sm" style={{ background: s.color }}>{s.name.slice(0, 1).toLocaleUpperCase('tr')}</i>
                <span className="grow">
                  {s.name}
                  <small className={'debtor-sub ' + (f.noteLate ? 'warn-text' : 'muted')}>
                    {f.debt <= 0 ? `Peşin · ${f.creditLessons} ders hakkı` : payNoteText(f, formatDMY) ?? (f.overdue > 0 ? `${money(Math.round(f.overdue), cur)} gecikmiş` : 'Gecikme yok')}
                  </small>
                </span>
                <b className={f.debt <= 0 ? 'ok' : f.overdue > 0 ? 'warn-text' : 'muted'}>{money(Math.round(f.debt || f.credit), cur)}</b>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
