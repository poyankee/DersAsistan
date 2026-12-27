import { useMemo } from 'react'
import { Check, Plus } from 'lucide-react'
import type { OpenEvent } from '../App'
import type { CalEvent } from '../lib/types'
import { eventColor, lessonName, useData } from '../lib/store'
import { fromMinutes, nowHM, toMinutes, todayISO } from '../lib/date'
import { findFreeGaps } from '../lib/freeSlots'
import { isOff } from '../lib/status'

type Item =
  | { type: 'ev'; at: number; ev: CalEvent }
  | { type: 'gap'; at: number; from: number; to: number }
  | { type: 'now'; at: number }

const len = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} sa${m % 60 ? ` ${m % 60} dk` : ''}` : `${m} dk`)
const KIND: Record<string, string> = { kurum: 'Kurum dersi', ozel: 'Özel ders', diger: 'Kişisel' }

/**
 * Günün zaman çizelgesi: dersler saat sırasıyla, aralarındaki boş saatler (en az 45 dk,
 * dokununca o saate ders eklenir) ve bugünse "şimdi" çizgisi.
 */
export default function DayTimeline({ day, openEvent, onNew }: { day: string; openEvent: OpenEvent; onNew: (date: string, start: string, end: string) => void }) {
  const data = useData()
  const today = todayISO()
  const now = toMinutes(nowHM())
  const items = useMemo(() => {
    const evs = data.events.filter((e) => e.date === day).sort((a, b) => a.start.localeCompare(b.start))
    const s = data.settings
    const gaps = findFreeGaps(data, day, 1, 45, { dayStart: s.dayStart, dayEnd: s.dayEnd })
      .map((g) => ({ from: day === today ? Math.max(toMinutes(g.start), Math.ceil(now / 15) * 15) : toMinutes(g.start), to: toMinutes(g.end) }))
      .filter((g) => g.to - g.from >= 45)
    const list: Item[] = [
      ...evs.map((ev) => ({ type: 'ev' as const, at: toMinutes(ev.start), ev })),
      ...gaps.map((g) => ({ type: 'gap' as const, at: g.from, ...g })),
    ]
    if (day === today) list.push({ type: 'now', at: now })
    // "Şimdi" çizgisi aynı dakikada başlayan dersten önce gelir
    return list.sort((a, b) => a.at - b.at || (a.type === 'now' ? -1 : b.type === 'now' ? 1 : 0))
  }, [data, day, today, now])

  const hasEvents = items.some((x) => x.type === 'ev')
  return (
    <ol className="day-tl">
      {!hasEvents && <li className="dt-empty muted">{day === today ? 'Bugün ders yok.' : 'Bu gün ders yok.'}</li>}
      {items.map((it) => {
        if (it.type === 'now') {
          return (
            <li key="now" className="dt-now" aria-label={`Şu an ${fromMinutes(it.at)}`}>
              <span className="dt-time">{fromMinutes(it.at)}</span>
              <span className="dt-line" />
            </li>
          )
        }
        if (it.type === 'gap') {
          return (
            <li key={'g' + it.from} className="dt-gap">
              <span className="dt-time" />
              <button className="free-chip" onClick={() => onNew(day, fromMinutes(it.from), fromMinutes(Math.min(it.to, it.from + 60)))} title="Bu saate ders ekle">
                <b>{fromMinutes(it.from)} – {fromMinutes(it.to)}</b>
                <small>Boş · {len(it.to - it.from)}</small>
                <Plus size={15} />
              </button>
            </li>
          )
        }
        const e = it.ev
        const off = isOff(e)
        const live = !off && day === today && toMinutes(e.start) <= now && toMinutes(e.end) > now
        const past = !off && (day < today || (day === today && toMinutes(e.end) <= now))
        const pct = live ? Math.round(((now - toMinutes(e.start)) / Math.max(1, toMinutes(e.end) - toMinutes(e.start))) * 100) : 0
        return (
          <li key={e.id} className={'dt-ev' + (live ? ' live' : '') + (past ? ' past' : '') + (off ? ' off' : '')} style={{ ['--ev' as string]: eventColor(data, e) }}>
            <span className="dt-time">{e.start}<small>{e.end}</small></span>
            <button className="dt-card" onClick={() => openEvent(e)}>
              <span className="dt-main">
                <b>{lessonName(data, e, true)}</b>
                <small>{off ? 'İptal' : KIND[e.kind] ?? ''}</small>
                {e.topic && <em>{e.topic.split('\n')[0]}</em>}
              </span>
              {live && <span className="dt-tag live">Şimdi</span>}
              {past && <span className={'dt-tag' + (e.topic ? ' ok' : ' wait')} title={e.topic ? 'Konu yazıldı' : 'Konu yazılmadı'}>{e.topic ? <Check size={13} strokeWidth={3} /> : 'Konu?'}</span>}
              {live && <span className="dt-progress"><i style={{ width: `${pct}%` }} /></span>}
            </button>
          </li>
        )
      })}
    </ol>
  )
}
