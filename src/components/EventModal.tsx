import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import type { CalEvent, EventKind, LessonStatus } from '../lib/types'
import { SUB_LABEL, deleteEvents, eventTitle, saveCategory, saveEvents, saveGroup, useData, savedToast } from '../lib/store'
import { TR_DAYS, TR_DAYS_SHORT, addDays, formatDMY, fromMinutes, toMinutes, todayISO, weekdayIndex } from '../lib/date'
import { PALETTE, uid } from '../lib/util'
import { applyShiftToSeries, conflictsOf, futureSeriesEvents } from '../lib/eventOps'
import { isFullHoliday } from '../lib/holidays'
import { eventCounts } from '../lib/countdown'
import { showToast } from '../lib/toast'
import Modal from './Modal'
import TimePicker from './TimePicker'
import DateInput from './DateInput'

export const STATUS_LABEL: Record<LessonStatus, string> = {
  planned: 'Planlandı',
  done: 'Yapıldı',
  cancelled: 'İptal',
  postponed: 'Ertelendi',
}

const KIND_LABEL: Record<EventKind, string> = { ozel: 'Özel ders', kurum: 'Kurum dersi', diger: 'Kişisel' }
const DURATIONS = [40, 60, 90, 120]

/** Sade etkinlik formu: ne, ne zaman, tekrar. Konu/ödev/ücret burada yok (öğrenci/sınıf dosyasında). */
export default function EventModal({ initial, onClose }: { initial: CalEvent | Partial<CalEvent>; onClose: () => void }) {
  const data = useData()
  const isNew = !('id' in initial && initial.id && data.events.some((e) => e.id === initial.id))
  const [ev, setEv] = useState<CalEvent>(() => ({
    id: uid(),
    kind: data.students.length ? 'ozel' : 'diger',
    date: todayISO(),
    start: '17:00',
    end: '18:00',
    title: '',
    status: 'planned',
    createdAt: Date.now(),
    ...initial,
  } as CalEvent))
  const [repeat, setRepeat] = useState(false)
  // Tekrar günleri (0 = Pzt) ve her günün başlangıç saati; seçili günün saati formdaki saattir
  const [repeatDays, setRepeatDays] = useState<number[]>([])
  const [dayTimes, setDayTimes] = useState<Record<number, string>>({})
  const [skipHolidays, setSkipHolidays] = useState(false)
  // Toplu etüt / deneme: belirli bir sınıfa değil tüm sınıflara
  const [toplu, setToplu] = useState(() => initial.kind === 'kurum' && !!initial.sub && !initial.groupCode && !!initial.id)
  const [until, setUntil] = useState(() => addDays(ev.date, 7 * 16))
  const [error, setError] = useState('')
  const [newCat, setNewCat] = useState<string | null>(null)

  const set = <K extends keyof CalEvent>(k: K, v: CalEvent[K]) => setEv((p) => ({ ...p, [k]: v }))
  const dur = toMinutes(ev.end) - toMinutes(ev.start)
  const setDur = (m: number) => setEv((p) => ({ ...p, end: fromMinutes(Math.min(24 * 60 - 1, toMinutes(p.start) + m)) }))
  const conflicts = conflictsOf(data, ev)
  const series = ev.seriesId ? data.events.filter((e) => e.seriesId === ev.seriesId) : []
  const lockedKind = !isNew && !!ev.importKeys
  const groups = Object.values(data.groups).sort((a, b) => a.code.localeCompare(b.code))
  const activeStudents = data.students.filter((s) => s.active || s.id === ev.studentId).sort((a, b) => a.name.localeCompare(b.name, 'tr'))

  const baseDay = weekdayIndex(ev.date)
  const days = [...new Set([baseDay, ...repeatDays])].sort((a, b) => a - b)
  const startOf = (wd: number) => (wd === baseDay ? ev.start : dayTimes[wd] ?? ev.start)
  const repeatDates = useMemo(() => {
    if (!isNew || !repeat) return { items: [] as { date: string; start: string }[], holidays: 0, skipped: 0 }
    const items: { date: string; start: string }[] = []
    let holidays = 0
    let skipped = 0
    for (let d = addDays(ev.date, 1); d <= until; d = addDays(d, 1)) {
      const wd = weekdayIndex(d)
      if (!days.includes(wd)) continue
      if (isFullHoliday(data, d)) {
        holidays++
        if (skipHolidays) {
          skipped++
          continue
        }
      }
      items.push({ date: d, start: startOf(wd) })
    }
    return { items, holidays, skipped }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNew, repeat, ev.date, ev.start, until, data, repeatDays, dayTimes, skipHolidays])

  const save = () => {
    if (toMinutes(ev.end) <= toMinutes(ev.start)) return setError('Bitiş saati başlangıçtan sonra olmalı.')
    if (ev.kind === 'ozel' && !ev.studentId) return setError('Lütfen öğrenci seçin.')
    if (ev.kind === 'kurum' && !ev.groupCode && !(toplu && ev.sub)) return setError('Lütfen sınıf seçin.')
    if (ev.kind === 'diger' && !ev.title.trim()) return setError('Lütfen bir başlık yazın.')
    const student = data.students.find((s) => s.id === ev.studentId)
    const base: CalEvent = {
      ...ev,
      groupCode: ev.kind === 'kurum' && !(toplu && ev.sub) ? ev.groupCode : undefined,
      sub: ev.kind === 'kurum' ? ev.sub : undefined,
      studentId: ev.kind === 'ozel' ? ev.studentId : undefined,
      categoryId: ev.kind === 'diger' ? ev.categoryId : undefined,
      // Ücret formda sorulmaz: öğrencinin kayıtlı ücretinden gelir
      fee: ev.kind === 'ozel' ? (isNew || ev.studentId !== (initial as CalEvent).studentId ? student?.fee : ev.fee) : undefined,
      title: ev.kind === 'kurum' ? (toplu && ev.sub ? `${SUB_LABEL[ev.sub]} · Tüm sınıflar` : ev.groupCode!) : ev.kind === 'ozel' ? student?.name ?? '' : ev.title.trim(),
    }
    const out: CalEvent[] = [base]
    if (isNew && repeat) {
      base.seriesId = uid()
      for (const it of repeatDates.items) out.push({ ...base, id: uid(), date: it.date, start: it.start, end: fromMinutes(Math.min(24 * 60 - 1, toMinutes(it.start) + dur)), status: 'planned' })
    }
    saveEvents(out)
    const before = initial as CalEvent
    if (!isNew && before.seriesId && (before.date !== base.date || before.start !== base.start || before.end !== base.end)) {
      const future = futureSeriesEvents(data, before)
      if (future.length && confirm(`Bu değişiklik sonraki ${future.length} derse de uygulansın mı?`)) {
        const snapshot = future.map((e) => ({ ...e }))
        const n = applyShiftToSeries(before, base)
        showToast(`${n} ders daha güncellendi`, [{ label: 'Geri al', run: () => saveEvents(snapshot) }])
      }
    }
    if (isNew) showToast(out.length > 1 ? `${out.length} ders eklendi` : `${eventTitle(data, base)} eklendi`, [{ label: 'Geri al', run: () => deleteEvents(out.map((e) => e.id), { trash: false }) }])
    else savedToast('Değişiklik kaydedildi')
    onClose()
  }

  const remove = (scope: 'one' | 'future') => {
    const ids = scope === 'one' ? [ev.id] : series.filter((e) => e.date >= ev.date).map((e) => e.id)
    if (!confirm(scope === 'one' ? 'Bu etkinlik silinsin mi?' : `Bu ve sonraki ${ids.length} tekrar silinsin mi?`)) return
    deleteEvents(ids)
    showToast(`${ids.length} etkinlik silindi (Ayarlar → Çöp kutusu'ndan geri alınabilir)`)
    onClose()
  }

  const addCategory = () => {
    if (!newCat?.trim()) return
    const used = new Set(data.categories.map((c) => c.color))
    const c = { id: uid(), name: newCat.trim(), color: PALETTE.find((x) => !used.has(x)) ?? PALETTE[0] }
    saveCategory(c)
    set('categoryId', c.id)
    setNewCat(null)
  }

  return (
    <Modal
      title={isNew ? 'Yeni etkinlik' : 'Etkinliği düzenle'}
      onClose={onClose}
      footer={
        <>
          {!isNew && <button className="btn danger" onClick={() => remove('one')}>Sil</button>}
          {!isNew && series.filter((e) => e.date >= ev.date).length > 1 && <button className="btn danger ghost" onClick={() => remove('future')}>Sonrakileri de sil</button>}
          <div className="spacer" />
          <button className="btn" onClick={onClose}>Vazgeç</button>
          <button className="btn primary" onClick={save}>Kaydet</button>
        </>
      }
    >
      {error && <div className="error">{error}</div>}

      {!lockedKind && (
        <div className="seg">
          {(['ozel', 'kurum', 'diger'] as EventKind[]).map((k) => (
            <button key={k} className={ev.kind === k ? 'active' : ''} onClick={() => set('kind', k)}>{KIND_LABEL[k]}</button>
          ))}
        </div>
      )}

      {ev.kind === 'ozel' && (
        <label className="field">
          <span>Öğrenci</span>
          <select value={ev.studentId ?? ''} onChange={(e) => set('studentId', e.target.value || undefined)}>
            <option value="">Seçin…</option>
            {activeStudents.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          {data.students.length === 0 && <small className="muted">Önce "Öğrenciler" sekmesinden öğrenci ekleyin.</small>}
        </label>
      )}
      {ev.kind === 'kurum' && (
        <>
          <div className="seg small" style={{ marginBottom: 8 }}>
            <button className={!ev.sub ? 'active' : ''} onClick={() => { set('sub', undefined); setToplu(false) }}>Ders</button>
            <button className={ev.sub === 'etut' ? 'active' : ''} onClick={() => set('sub', 'etut')}>Etüt</button>
            <button className={ev.sub === 'deneme' ? 'active' : ''} onClick={() => set('sub', 'deneme')}>Deneme sınavı</button>
          </div>
          {lockedKind ? <p className="muted small" style={{ margin: '0 0 6px' }}>Kurum programından · {data.groups[ev.groupCode ?? '']?.name ?? ev.groupCode}</p> : (
            <label className="field">
              <span>Sınıf</span>
              <select
                value={toplu && ev.sub ? '__tum' : ev.groupCode ?? ''}
                onChange={(e) => {
                  setToplu(e.target.value === '__tum')
                  if (e.target.value === '__tum') return set('groupCode', undefined)
                  if (e.target.value !== '__yeni') return set('groupCode', e.target.value || undefined)
                  const code = prompt('Yeni sınıfın kodu ya da adı (ör. 8-H, Etüt grubu):')?.trim()
                  if (!code) return
                  if (!data.groups[code]) saveGroup({ code, color: PALETTE[Object.keys(data.groups).length % PALETTE.length] })
                  set('groupCode', code)
                }}
              >
                <option value="">Seçin…</option>
                {ev.sub && <option value="__tum">Tüm sınıflar (toplu {ev.sub === 'deneme' ? 'deneme' : 'etüt'})</option>}
                {groups.map((g) => <option key={g.code} value={g.code}>{g.name ? `${g.name} (${g.code})` : g.code}</option>)}
                <option value="__yeni">+ Yeni sınıf…</option>
              </select>
            </label>
          )}
        </>
      )}
      {ev.kind === 'diger' && (
        <>
          <label className="field">
            <span>Başlık</span>
            <input value={ev.title} onChange={(e) => set('title', e.target.value)} placeholder="ör. Eğitim Yönetimi dersi" />
          </label>
          <div className="chips cat-chips">
            {data.categories.map((c) => (
              <button key={c.id} className={'chip' + (ev.categoryId === c.id ? ' sel' : '')} onClick={() => set('categoryId', ev.categoryId === c.id ? undefined : c.id)}>
                <i className="dot" style={{ background: c.color }} />{c.name}
              </button>
            ))}
            {newCat === null ? (
              <button className="chip" onClick={() => setNewCat('')}><Plus size={13} /> Kategori</button>
            ) : (
              <span className="row middle" style={{ minHeight: 0, gap: 4 }}>
                <input className="mini-input" style={{ width: 130 }} autoFocus value={newCat} onChange={(e) => setNewCat(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addCategory()} placeholder="ör. Spor" />
                <button className="btn small" onClick={addCategory}>Ekle</button>
              </span>
            )}
          </div>
        </>
      )}

      <div className="row wrap">
        <div className="field"><span>Tarih</span><DateInput value={ev.date} onChange={(v) => set('date', v)} /></div>
        <div className="field">
          <span>Başlangıç</span>
          <TimePicker label="Başlangıç" value={ev.start} onChange={(v) => setEv((p) => ({ ...p, start: v, end: fromMinutes(Math.min(24 * 60 - 1, toMinutes(v) + Math.max(dur, 15))) }))} />
        </div>
        <div className="field"><span>Bitiş</span><TimePicker label="Bitiş" value={ev.end} onChange={(v) => set('end', v)} /></div>
      </div>
      <div className="chips" style={{ marginTop: -2 }}>
        {DURATIONS.map((m) => <button key={m} className={'chip' + (dur === m ? ' sel' : '')} onClick={() => setDur(m)}>{m < 60 ? `${m} dk` : m % 60 ? `${Math.floor(m / 60)},5 saat` : `${m / 60} saat`}</button>)}
      </div>

      {isNew && (
        <div className="repeat-box">
          <label className="check"><input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} /> Her hafta tekrarla</label>
          {repeat && (
            <>
              <div className="field" style={{ margin: '8px 0 4px' }}>
                <span>Hangi günler? <small className="muted">(haftada birden çok gün seçebilirsiniz)</small></span>
                <div className="chips">
                  {TR_DAYS_SHORT.map((l, i) => (
                    <button
                      key={l}
                      className={'chip' + (days.includes(i) ? ' sel' : '')}
                      disabled={i === baseDay}
                      title={i === baseDay ? 'Etkinliğin kendi günü' : undefined}
                      onClick={() => setRepeatDays((r) => (r.includes(i) ? r.filter((x) => x !== i) : [...r, i]))}
                    >{l}</button>
                  ))}
                </div>
              </div>
              {days.length > 1 && (
                <div className="repeat-times">
                  {days.map((wd) => (
                    <div key={wd} className="rt-row">
                      <b>{TR_DAYS[wd]}</b>
                      {wd === baseDay ? <span className="muted small">{ev.start} (yukarıdaki saat)</span> : (
                        <TimePicker label={`${TR_DAYS[wd]} başlangıç`} value={startOf(wd)} onChange={(v) => setDayTimes((t) => ({ ...t, [wd]: v }))} />
                      )}
                    </div>
                  ))}
                  <small className="muted">Süre her gün aynı: {dur} dk</small>
                </div>
              )}
              <div className="row middle wrap" style={{ minHeight: 0 }}>
                <span className="muted small">Son tarih</span>
                <DateInput value={until} min={ev.date} onChange={setUntil} />
                <span className="muted small">{repeatDates.items.length + 1} etkinlik</span>
              </div>
              {repeatDates.holidays > 0 && (
                <label className="check small">
                  <input type="checkbox" checked={skipHolidays} onChange={(e) => setSkipHolidays(e.target.checked)} />
                  Resmi tatillere denk gelen {repeatDates.holidays} günü atla <span className="muted">(seçmezseniz eklenir, takvimde tatil olarak görünür)</span>
                </label>
              )}
            </>
          )}
        </div>
      )}

      {ev.date >= todayISO() && !(isNew && repeat) && (
        <label className="check"><input type="checkbox" checked={eventCounts(ev, todayISO())} onChange={(e) => set('countdown', e.target.checked)} /> Ana sayfada geri sayımda göster</label>
      )}

      {conflicts.length > 0 && (
        <div className="conflict">Bu saatte başka etkinlik var: {conflicts.map((c) => `${eventTitle(data, c)} (${c.start}–${c.end})`).join(', ')}</div>
      )}
      {!isNew && ev.status === 'cancelled' && <p className="muted small">Bu etkinlik iptal edilmiş ({formatDMY(ev.date)}).</p>}
    </Modal>
  )
}
