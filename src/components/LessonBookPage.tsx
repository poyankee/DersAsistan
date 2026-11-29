import { useMemo, useState } from 'react'
import { BellOff, Check, CheckCheck, NotebookPen, RotateCcw, Search, X } from 'lucide-react'
import type { OpenEvent } from '../App'
import type { CalEvent } from '../lib/types'
import { eventColor, saveEvents, saveGroup, saveStudent, savedToast, setData, subSuffix, useData } from '../lib/store'
import { TR_DAYS, addDays, formatDMY, nowHM, todayISO, weekdayIndex } from '../lib/date'
import { happened, isOff } from '../lib/status'
import { pendingLogs } from '../lib/lessonLog'
import { useIncremental } from './ShowMore'
import PageArt from './PageArt'

type Tab = 'bekleyen' | 'yazilan'
type Kind = '' | 'ozel' | 'kurum'

const nameOf = (d: ReturnType<typeof useData>, e: CalEvent) =>
  e.kind === 'kurum' && e.groupCode ? (d.groups[e.groupCode]?.name || e.groupCode) + subSuffix(e, d.groups[e.groupCode]?.name || e.groupCode)
  : e.kind === 'ozel' && e.studentId ? d.students.find((s) => s.id === e.studentId)?.name ?? e.title
  : e.title

const dayHead = (iso: string, today: string) =>
  iso === today ? 'Bugün' : iso === addDays(today, -1) ? 'Dün' : `${formatDMY(iso)} ${TR_DAYS[weekdayIndex(iso)]}`

/**
 * Ders Defteri: tüm derslerin konu kayıtları tek yerde.
 * Bekleyenler: yapılmış ama konusu yazılmamış dersler (yaz, "gerek yok" de ya da o sınıf/öğrenci için hiç sorma).
 * Yazılanlar: işlenen konular ve ödevler, öğrenci/sınıfa göre süzülebilir.
 */
export default function LessonBookPage({ openEvent }: { openEvent: OpenEvent }) {
  const data = useData()
  const today = todayISO()
  const now = nowHM()
  const [tab, setTab] = useState<Tab>('bekleyen')
  const [kind, setKind] = useState<Kind>('')
  const [who, setWho] = useState('')
  const [q, setQ] = useState('')
  const [text, setText] = useState<Record<string, string>>({})

  const whoKey = (e: CalEvent) => (e.studentId ? 's:' + e.studentId : e.groupCode ? 'g:' + e.groupCode : '')
  const match = (e: CalEvent) => (!kind || e.kind === kind) && (!who || whoKey(e) === who)

  const pending = useMemo(() => pendingLogs(data, today, now).filter(match), [data, today, now, kind, who]) // eslint-disable-line react-hooks/exhaustive-deps
  const written = useMemo(() => {
    const ql = q.trim().toLocaleLowerCase('tr')
    return data.events
      .filter((e) => e.kind !== 'diger' && (e.topic || e.homework) && !isOff(e) && match(e))
      .filter((e) => !ql || [e.topic, e.homework, nameOf(data, e)].some((x) => x?.toLocaleLowerCase('tr').includes(ql)))
      .sort((a, b) => (b.date + b.start).localeCompare(a.date + a.start))
  }, [data, kind, who, q]) // eslint-disable-line react-hooks/exhaustive-deps
  const [pShown, pMore] = useIncremental(pending, 40)
  const [wShown, wMore] = useIncremental(written, 40)

  // Süzgeç seçenekleri: dersi olan öğrenci ve sınıflar
  const people = useMemo(() => {
    const m = new Map<string, string>()
    for (const e of data.events) {
      if (e.kind === 'diger' || isOff(e) || !happened(e, today, now)) continue
      const k = whoKey(e)
      if (k && (!kind || e.kind === kind)) m.set(k, e.studentId ? nameOf(data, e) : data.groups[e.groupCode!]?.name || e.groupCode!)
    }
    return [...m].sort((a, b) => a[1].localeCompare(b[1], 'tr'))
  }, [data, kind, today, now])  

  const save = (e: CalEvent) => {
    const t = (text[e.id] ?? '').trim()
    saveEvents([{ ...e, status: 'done', topic: t || e.topic }])
    savedToast(t ? `${nameOf(data, e)}: konu kaydedildi` : `${nameOf(data, e)} listeden kaldırıldı`)
    setText((x) => ({ ...x, [e.id]: '' }))
  }
  const mute = (e: CalEvent) => {
    if (e.groupCode && data.groups[e.groupCode]) saveGroup({ ...data.groups[e.groupCode], noLog: true })
    else if (e.studentId) {
      const s = data.students.find((x) => x.id === e.studentId)
      if (s) saveStudent({ ...s, noLog: true })
    }
    savedToast(`${nameOf(data, e).split(' · ')[0]} için artık konu sorulmayacak`)
  }
  const doneAll = () => {
    if (!confirm(`Listedeki ${pending.length} ders konusuz "yapıldı" sayılıp listeden kaldırılsın mı?`)) return
    saveEvents(pending.map((e) => ({ ...e, status: 'done' as const })))
    savedToast(`${pending.length} ders listeden kaldırıldı`)
  }
  const mutedGroups = Object.values(data.groups).filter((g) => g.noLog)
  const mutedStudents = data.students.filter((s) => s.noLog)
  const unmuteAll = () =>
    setData((d) => ({
      ...d,
      groups: Object.fromEntries(Object.entries(d.groups).map(([k, g]) => [k, { ...g, noLog: undefined }])),
      students: d.students.map((s) => (s.noLog ? { ...s, noLog: undefined } : s)),
    }))

  // Günlere göre gruplama
  const groupByDay = (list: CalEvent[]) => {
    const out: { day: string; items: CalEvent[] }[] = []
    for (const e of list) {
      const last = out[out.length - 1]
      if (last && last.day === e.date) last.items.push(e)
      else out.push({ day: e.date, items: [e] })
    }
    return out
  }

  return (
    <div className="page book">
      <div className="page-head art-head">
        <PageArt />
        <h2>Ders Defteri</h2>
      </div>

      <div className="seg tabs-seg">
        <button className={tab === 'bekleyen' ? 'active' : ''} onClick={() => setTab('bekleyen')}><NotebookPen size={15} /> Bekleyenler {pendingLogs(data, today, now).length > 0 && `(${pendingLogs(data, today, now).length})`}</button>
        <button className={tab === 'yazilan' ? 'active' : ''} onClick={() => setTab('yazilan')}><CheckCheck size={15} /> Yazılanlar</button>
      </div>

      <div className="filters list-tools book-filters">
        <div className="seg small inline-seg">
          {([['', 'Tümü'], ['ozel', 'Özel dersler'], ['kurum', 'Kurum']] as const).map(([k, l]) => (
            <button key={k} className={kind === k ? 'active' : ''} onClick={() => { setKind(k); setWho('') }}>{l}</button>
          ))}
        </div>
        <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="Öğrenci ya da sınıf">
          <option value="">Tüm öğrenci ve sınıflar</option>
          {people.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
        </select>
        {tab === 'yazilan' && <label className="search-box"><Search size={16} /><input placeholder="Konu ya da ödevde ara…" value={q} onChange={(e) => setQ(e.target.value)} /></label>}
        {tab === 'bekleyen' && pending.length > 1 && <button className="btn small ghost" onClick={doneAll}><CheckCheck size={15} /> Hepsini yapıldı say</button>}
      </div>

      {tab === 'bekleyen' && (
        pending.length === 0 ? (
          <div className="empty-hint"><p>✍️ Bekleyen kayıt yok. Ders bitince konusu yazılmamışsa burada listelenir.</p></div>
        ) : (
          <>
            <p className="muted small">Konuyu yazıp Enter'a basın. Yazmaya gerek olmayan dersi <b>✕</b> ile listeden kaldırın (ders yapılmış sayılır). Bir sınıf ya da öğrenci için hiç sorulmasın istiyorsanız <BellOff size={13} /> düğmesini kullanın.</p>
            {groupByDay(pShown).map((g) => (
              <section key={g.day} className="book-day">
                <h4>{dayHead(g.day, today)}</h4>
                <ul className="book-list">
                  {g.items.map((e) => (
                    <li key={e.id} style={{ ['--ev' as string]: eventColor(data, e) }}>
                      <button className="bl-name" onClick={() => openEvent(e)}>
                        <i />
                        <b>{nameOf(data, e)}</b>
                        <small>{e.start}–{e.end}</small>
                      </button>
                      <div className="bl-input">
                        <input
                          value={text[e.id] ?? ''}
                          onChange={(ev) => setText((x) => ({ ...x, [e.id]: ev.target.value }))}
                          onKeyDown={(ev) => ev.key === 'Enter' && (text[e.id] ?? '').trim() && save(e)}
                          placeholder="Ne işlendi?"
                          aria-label={`${nameOf(data, e)} dersinde işlenen konu`}
                        />
                        <button className="bl-btn ok" disabled={!(text[e.id] ?? '').trim()} onClick={() => save(e)} aria-label="Konuyu kaydet" title="Kaydet"><Check size={16} /></button>
                        <button className="bl-btn" onClick={() => save(e)} aria-label="Gerek yok, listeden kaldır" title="Gerek yok (listeden kaldır)"><X size={16} /></button>
                        <button className="bl-btn" onClick={() => mute(e)} aria-label="Bu sınıf / öğrenci için sorma" title="Bu sınıf / öğrenci için hiç sorma"><BellOff size={16} /></button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            {pMore}
          </>
        )
      )}

      {tab === 'yazilan' && (
        written.length === 0 ? <div className="empty-hint"><p>Henüz yazılmış konu yok.</p></div> : (
          <>
            {groupByDay(wShown).map((g) => (
              <section key={g.day} className="book-day">
                <h4>{dayHead(g.day, today)}</h4>
                <ul className="book-list written">
                  {g.items.map((e) => (
                    <li key={e.id} style={{ ['--ev' as string]: eventColor(data, e) }}>
                      <button className="bl-row" onClick={() => openEvent(e)}>
                        <span className="bl-name"><i /><b>{nameOf(data, e)}</b><small>{e.start}–{e.end}</small></span>
                        {e.topic && <span className="bl-topic pre">{e.topic}</span>}
                        {e.homework && <small className="bl-hw">Ödev: {e.homework}</small>}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            {wMore}
          </>
        )
      )}

      {(mutedGroups.length > 0 || mutedStudents.length > 0) && (
        <div className="book-muted">
          <span className="muted small"><BellOff size={13} /> Konu sorulmayanlar:</span>
          {mutedGroups.map((g) => <button key={g.code} className="chip" onClick={() => saveGroup({ ...g, noLog: undefined })} title="Yeniden sor">{g.name || g.code} <X size={12} /></button>)}
          {mutedStudents.map((s) => <button key={s.id} className="chip" onClick={() => saveStudent({ ...s, noLog: undefined })} title="Yeniden sor">{s.name} <X size={12} /></button>)}
          <button className="btn small ghost" onClick={unmuteAll}><RotateCcw size={13} /> Hepsini yeniden sor</button>
        </div>
      )}
    </div>
  )
}
