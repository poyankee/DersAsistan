import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react'
import { MemoEditor, MemosBox, MiniMonth, TasksBox, UpcomingBox, dayWord } from './HomeExtras'
import { ArrowRight, BarChart3, Bell, BellRing, BookOpen, CalendarDays, CalendarPlus, Check, ChevronLeft, ChevronRight, Clock, FileText, GraduationCap, Layers, ListTodo, Moon, Play, Plus, Search, Settings, SlidersHorizontal, Sun, Sunrise, Timer, Users, Zap } from 'lucide-react'
import type { OpenEvent } from '../App'
import type { Exam, Memo, Task } from '../lib/types'
import { eventColor, eventTitle, setData, useData, lessonName } from '../lib/store'
import { addDays, formatDMY, formatLong, nowHM, toMinutes, todayISO } from '../lib/date'
import { upcomingBills } from '../lib/bills'
import { isOff } from '../lib/status'
import { uid } from '../lib/util'
import SyncBadge from './SyncBadge'
import { HomeCardsEditor, homeOrder, type HomeCard } from './HomeCards'
import Modal from './Modal'
import Landscape from './Landscape'
import FreeSlotsModal from './FreeSlotsModal'
import { AlertsBox, CountdownBox, FreeBox, PendingBox, WeekBox, quoteOfDay } from './HomeBoxes'
import { happened } from '../lib/status'
import { pendingLogs } from '../lib/lessonLog'
import { useScene } from '../lib/useScene'
import { sceneSetting } from '../lib/scenes'

/** Saate göre selamlama: 05–12 günaydın, 12–18 iyi günler, 18–22 iyi akşamlar, 22–05 iyi geceler */
export function greeting(min: number) {
  if (min >= 5 * 60 && min < 12 * 60) return { text: 'Günaydın', Icon: Sunrise }
  if (min >= 12 * 60 && min < 18 * 60) return { text: 'İyi günler', Icon: Sun }
  if (min >= 18 * 60 && min < 22 * 60) return { text: 'İyi akşamlar', Icon: Moon }
  return { text: 'İyi geceler', Icon: Moon }
}

function relative(mins: number) {
  if (mins < 60) return `${mins} dk`
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return m ? `${h} sa ${m} dk` : `${h} saat`
}


const WEEK_DAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']

/** Sade tema: haftanın günleri şeridi (dokununca o güne geçer; oklar bir gün ileri/geri gider) */
function WeekStrip({ day, today, onPick, hasLesson }: { day: string; today: string; onPick: (d: string) => void; hasLesson: (d: string) => boolean }) {
  const wd = (new Date(day + 'T12:00:00').getDay() + 6) % 7
  const start = addDays(day, -wd)
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i))
  return (
    <div className="week-strip">
      <button className="icon-btn" onClick={() => onPick(addDays(day, -1))} aria-label="Önceki gün"><ChevronLeft size={20} /></button>
      <div className="wk-days">
        {days.map((x, i) => (
          <button key={x} className={'wk-day' + (x === day ? ' sel' : '') + (x === today ? ' today' : '')} onClick={() => onPick(x)} aria-pressed={x === day} aria-label={formatLong(x)}>
            <span>{WEEK_DAYS[i]}</span>
            <b>{Number(x.slice(8))}</b>
            <i className={hasLesson(x) ? 'on' : ''} />
          </button>
        ))}
      </div>
      <button className="icon-btn" onClick={() => onPick(addDays(day, 1))} aria-label="Sonraki gün"><ChevronRight size={20} /></button>
    </div>
  )
}

/** Ana sayfa: selamlama, günün dersleri, sıradaki ders, hızlı işlemler, görevler, haftalık bakış, takvim, notlar, yaklaşanlar */
export default function TodayPage({ goBook, openEvent, goCalendar, goSettings, onSearch, openTask, goBills, goTasks, onNewEvent, onNewTask, goReports, reminderCount, onReminders, onOpenExam, onAddExam }: {
  onOpenExam: (x: Exam) => void
  onAddExam: () => void
  goBook?: () => void
  goBills: () => void
  goTasks: () => void
  openEvent: OpenEvent
  goCalendar: (date?: string) => void
  goSettings: () => void
  onSearch: () => void
  openTask: (t: Task) => void
  onNewEvent: (date?: string, start?: string, end?: string) => void
  onNewTask: () => void
  goReports: () => void
  reminderCount: number
  onReminders: () => void
}) {
  const data = useData()
  const scene = useScene()
  const [, tick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 30_000)
    return () => clearInterval(t)
  }, [])

  const today = todayISO()
  const [day, setDay] = useState(today)
  const [memoOpen, setMemoOpen] = useState<Memo | null>(null)
  const [bellOpen, setBellOpen] = useState(false)
  const [editCards, setEditCards] = useState(false)
  const [findFree, setFindFree] = useState(false)
  const now = toMinutes(nowHM())
  const { text, Icon } = greeting(now)
  const name = data.settings.userName?.trim()
  const sade = sceneSetting(data.settings.scene) === 'sade'

  const active = useMemo(
    () => data.events.filter((e) => !isOff(e)).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)),
    [data.events],
  )
  const dayEvents = data.events.filter((e) => e.date === day).sort((a, b) => a.start.localeCompare(b.start))
  const dayLessons = dayEvents.filter((e) => !isOff(e)).length
  const dayDone = dayEvents.filter((e) => happened(e, today, nowHM())).length
  const ongoing = active.find((e) => e.date === today && toMinutes(e.start) <= now && toMinutes(e.end) > now)
  const next = active.find((e) => e.date > today || (e.date === today && toMinutes(e.start) > now))
  const hero = ongoing ?? next
  const todayLeft = active.filter((e) => e.date === today && toMinutes(e.end) > now).length
  // Sıradaki dersin bir önceki kaydı: geçen ders ne işlendi, ödev ne verildi
  const lastOf = hero
    ? data.events
        .filter((e) => e.id !== hero.id && (e.topic || e.homework) && (hero.studentId ? e.studentId === hero.studentId : hero.groupCode ? e.groupCode === hero.groupCode : false) && e.date + e.start < hero.date + hero.start)
        .sort((a, b) => (b.date + b.start).localeCompare(a.date + a.start))[0]
    : undefined
  const todayAll = data.events.filter((e) => e.date === today && !isOff(e) && e.kind !== 'diger')
  const todayDone = todayAll.filter((e) => happened(e, today, nowHM())).length
  const pendingCount = pendingLogs(data, today, nowHM(), 7).length
  const tasksToday = data.tasks.filter((t) => !t.done && t.due && t.due <= today).length

  // Bildirimler: ödeme bekleyen dersler, gecikmiş ödemelerim, gecikmiş görevler
  const lateBills = useMemo(() => upcomingBills(data, today, 0).filter((r) => r.state === 'late' || r.due === today), [data, today])
  const lateTasks = data.tasks.filter((t) => !t.done && t.due && t.due < today)
  const bellCount = reminderCount + lateBills.length + lateTasks.length

  const subtitle = name
    ? todayLeft ? `Bugün ${todayLeft} dersin kaldı.` : active.some((e) => e.date === today) ? 'Bugünkü programın bitti. 🎉' : 'Bugün programın boş, iyi dinlenmeler.'
    : 'Adını eklemek için sağ üstteki daireye dokun.'

  const setName = () => {
    const v = prompt('Adınız (ana sayfadaki selamlamada görünür):', name ?? '')
    if (v === null) return
    setData((d) => ({ ...d, settings: { ...d.settings, userName: v.trim() || undefined } }))
  }

  // Ana sayfa kartları: kullanıcının seçtiği sırayla ve gizlenenler hariç çizilir
  const cards: Record<HomeCard, ReactNode> = {
    lessons: (
        <section className="hcard lessons-card">
          <div className="hcard-head">
            <h3><Layers size={20} /> {day === today ? 'Bugünün Dersleri' : `${dayWord(day, today)} Dersleri`}</h3>
            {dayLessons > 0 && <span className="count-pill ok">{dayDone}/{dayLessons} tamam</span>}
            <span className="spacer" />
            <button className="link-head" onClick={() => goCalendar(day)}>Tam programı gör <ArrowRight size={15} /></button>
          </div>
          {dayEvents.length === 0 ? (
            <div className="lessons-empty">
              <p className="muted">{day === today ? 'Bugün ders yok.' : 'Bu gün ders yok.'}</p>
              <button className="btn small" onClick={() => onNewEvent(day)}><Plus size={14} /> Ders ekle</button>
            </div>
          ) : (
            <div className="timeline">
              {dayEvents.map((e) => {
                const live = e === ongoing
                const past = day < today || (day === today && toMinutes(e.end) <= now)
                const Ico = e.kind === 'kurum' ? BookOpen : e.kind === 'ozel' ? Users : CalendarDays
                const pct = live ? Math.round(((now - toMinutes(e.start)) / Math.max(1, toMinutes(e.end) - toMinutes(e.start))) * 100) : 0
                return (
                  <button key={e.id} className={'tl-item' + (live ? ' live' : '') + (past ? ' past' : '') + (isOff(e) ? ' off' : '')} style={{ ['--ev' as string]: eventColor(data, e) }} onClick={() => openEvent(e)}>
                    <span className="tl-card">
                      {past && !isOff(e) && <span className={'tl-badge' + (e.topic ? ' ok' : '')} title={e.topic ? 'Konu yazıldı' : 'Konu yazılmadı'}>{e.topic ? <Check size={11} strokeWidth={3} /> : '✍️'}</span>}
                      {live && <span className="tl-badge live">Şimdi</span>}
                      <Ico size={24} strokeWidth={1.7} />
                      <b>{lessonName(data, e, true)}</b>
                      <small>{isOff(e) ? 'İptal' : `${e.start} – ${e.end}`}</small>
                      {e.topic && <em className="tl-topic">{e.topic.split('\n')[0]}</em>}
                      {live && <span className="tl-progress"><i style={{ width: `${pct}%` }} /></span>}
                    </span>
                    <span className="tl-dot" />
                  </button>
                )
              })}
            </div>
          )}
        </section>
    ),
    next: hero ? (
          <button className={'hcard next-card' + (hero === ongoing ? ' live' : '')} style={{ ['--ev' as string]: eventColor(data, hero) }} onClick={() => openEvent(hero)}>
            <span className="next-label">{hero === ongoing ? <><span className="pulse" /> Şu an</> : <><Clock size={18} /> Sıradaki Ders</>}</span>
            <b className="next-title">{lessonName(data, hero, true)}</b>
            <span className="next-row"><CalendarDays size={16} /> {dayWord(hero.date, today)}, {hero.start} – {hero.end}</span>
            <span className="next-row"><Timer size={16} /> {hero === ongoing ? `bitişe ${relative(toMinutes(hero.end) - now)}` : hero.date === today ? `${relative(toMinutes(hero.start) - now)} sonra` : eventTitle(data, hero) !== lessonName(data, hero, true) ? eventTitle(data, hero) : ' '}</span>
            {lastOf && (
              <span className="next-last">
                <small>Geçen ders · {formatDMY(lastOf.date)}</small>
                {lastOf.topic && <span>{lastOf.topic.split('\n')[0]}</span>}
                {lastOf.homework && <span className="hw">Ödev: {lastOf.homework}</span>}
              </span>
            )}
            <span className="next-btn"><Play size={16} fill="currentColor" /> {hero === ongoing ? 'Derse git' : 'Dersi aç'}</span>
            {scene && <span className="card-scene"><Landscape scene={scene} variant="card" /></span>}
          </button>
        ) : (
          <div className="hcard next-card empty">
            <span className="next-label"><Clock size={18} /> Sıradaki Ders</span>
            <b className="next-title">Planlı ders yok</b>
            <span className="next-row">Takvimden ders ekleyebilir ya da kurum programını yükleyebilirsin.</span>
          </div>
        ),
    quick: (
        <section className="hcard">
          <div className="hcard-head"><h3><Zap size={20} /> Hızlı İşlemler</h3></div>
          <div className="quick-grid six">
            <button onClick={() => onNewEvent()}><span className="qi accent"><CalendarPlus size={20} /></span>Yeni Ders</button>
            <button onClick={onNewTask}><span className="qi"><ListTodo size={20} /></span>Yeni Görev</button>
            <button onClick={onAddExam}><span className="qi"><GraduationCap size={20} /></span>Sınav Ekle</button>
            <button onClick={() => setMemoOpen({ id: uid(), text: '', createdAt: Date.now() })}><span className="qi"><FileText size={20} /></span>Not Ekle</button>
            <button onClick={() => setFindFree(true)}><span className="qi"><Search size={20} /></span>Boş Saat Bul</button>
            <button onClick={goReports}><span className="qi"><BarChart3 size={20} /></span>Rapor Al</button>
          </div>
        </section>
    ),
    tasks: <TasksBox openTask={openTask} goTasks={goTasks} />,
    week: <WeekBox onDay={setDay} />,
    pending: <PendingBox openEvent={openEvent} goBook={goBook} />,
    alerts: <AlertsBox onReminders={onReminders} goBills={goBills} goTasks={goTasks} />,
    free: <FreeBox day={day} onNew={(d, a, b) => onNewEvent(d, a, b)} onFind={() => setFindFree(true)} />,
    exams: <CountdownBox onOpenExam={onOpenExam} onAddExam={onAddExam} openTask={openTask} openEvent={openEvent} />,
    month: <MiniMonth day={day} onPick={setDay} onOpen={goCalendar} />,
    memos: <MemosBox onOpen={setMemoOpen} />,
    upcoming: <UpcomingBox openEvent={openEvent} goBills={goBills} openTask={openTask} />,
  }

  return (
    <div className="page home">
      <header className="home-head">
        <div className="home-hello">
          <h1>{text}{name ? `, ${name}` : ''} <span className="wave" aria-hidden>👋</span></h1>
          <p className="muted"><Icon size={15} /> {subtitle}</p>
        </div>
        {scene && <div className="home-scene"><Landscape scene={scene} variant="hero" /></div>}
        <div className="head-actions">
          <SyncBadge compact onClick={goSettings} />
          <button className="round-btn" onClick={onSearch} aria-label="Ara"><Search size={20} /></button>
          <button className="round-btn" onClick={() => setBellOpen(true)} aria-label={`Bildirimler${bellCount ? ` (${bellCount})` : ''}`}>
            <Bell size={20} />{bellCount > 0 && <em className="bell-dot">{bellCount > 9 ? '9+' : bellCount}</em>}
          </button>
          <button className="avatar-btn" onClick={setName} title={name ? `${name} · adı değiştir` : 'Adınızı ekleyin'}>{(name || '?').slice(0, 1).toLocaleUpperCase('tr')}</button>
          <button className="round-btn only-mobile" onClick={goSettings} aria-label="Ayarlar"><Settings size={20} /></button>
        </div>
      </header>

      <div className="home-sub">
        <div className="day-chips">
          {todayAll.length > 0 && <button className="day-chip" onClick={() => goCalendar(today)}><GraduationCap size={15} /> {todayDone}/{todayAll.length} ders</button>}
          {pendingCount > 0 && <button className="day-chip warn" onClick={() => document.getElementById('kayit-bekleyen')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}><FileText size={15} /> {pendingCount} kayıt bekliyor</button>}
          {tasksToday > 0 && <button className="day-chip" onClick={goTasks}><ListTodo size={15} /> {tasksToday} görev</button>}
          {reminderCount > 0 && <button className="day-chip warn" onClick={onReminders}><Bell size={15} /> {reminderCount} ödeme bekleniyor</button>}
        </div>
        <p className="day-quote">“{quoteOfDay(today)}”</p>
      </div>

      {sade ? (
        <div className="home-week">
          <div className="hw-top">
            <b>{formatLong(day)}</b>
            {day !== today && <button className="btn small" onClick={() => setDay(today)}>Bugüne dön</button>}
          </div>
          <WeekStrip day={day} today={today} onPick={setDay} hasLesson={(x) => data.events.some((e) => e.date === x && !isOff(e))} />
        </div>
      ) : (
      <div className="home-date">
        <CalendarDays size={22} />
        <b>{formatLong(day)}</b>
        <span className="spacer" />
        <button className="icon-btn" onClick={() => setDay(addDays(day, -1))} aria-label="Önceki gün"><ChevronLeft size={20} /></button>
        <button className={'btn small' + (day === today ? ' ghost' : '')} onClick={() => setDay(today)}>Bugün</button>
        <button className="icon-btn" onClick={() => setDay(addDays(day, 1))} aria-label="Sonraki gün"><ChevronRight size={20} /></button>
      </div>
      )}

      <div className="home-grid">
        {homeOrder(data.settings).map((id) => <Fragment key={id}>{cards[id]}</Fragment>)}
        <button className="home-edit" onClick={() => setEditCards(true)}><SlidersHorizontal size={15} /> Ana sayfayı düzenle</button>
      </div>

      {findFree && <FreeSlotsModal from={day} onPick={(d, a, b) => { setFindFree(false); onNewEvent(d, a, b) }} onClose={() => setFindFree(false)} />}
      {editCards && <Modal title="Ana sayfayı düzenle" onClose={() => setEditCards(false)}><HomeCardsEditor /></Modal>}
      {memoOpen && <MemoEditor memo={memoOpen} onClose={() => setMemoOpen(null)} />}
      {bellOpen && (
        <Modal title={<span className="row-title"><BellRing size={19} /> Bildirimler</span>} onClose={() => setBellOpen(false)}>
          {bellCount === 0 ? <p className="muted">Yeni bildirim yok. 🎉</p> : (
            <div className="choice-list">
              {reminderCount > 0 && (
                <button className="choice" onClick={() => { setBellOpen(false); onReminders() }}>
                  <b>💳 {reminderCount} dersin ödemesi bekleniyor</b>
                  <small>Ödeme alındıysa işaretleyin ya da sonraya bırakın.</small>
                </button>
              )}
              {lateBills.length > 0 && (
                <button className="choice" onClick={() => { setBellOpen(false); goBills() }}>
                  <b>🧾 {lateBills.length} ödemenin son günü geldi / geçti</b>
                  <small>{lateBills.map((r) => r.bill.name).join(', ')}</small>
                </button>
              )}
              {lateTasks.length > 0 && (
                <button className="choice" onClick={() => { setBellOpen(false); goTasks() }}>
                  <b>⏰ {lateTasks.length} görevin tarihi geçti</b>
                  <small>{lateTasks.slice(0, 3).map((t) => t.title).join(', ')}{lateTasks.length > 3 ? '…' : ''}</small>
                </button>
              )}
            </div>
          )}
        </Modal>
      )}
    </div>
  )
}
