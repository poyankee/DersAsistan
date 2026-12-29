import { DEFAULT_SERVER } from './lib/sync'
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { BarChart3, NotebookPen, PanelLeftClose, PanelLeftOpen, CalendarDays, CalendarPlus, FileText, GraduationCap, Home, ListTodo, Plus, Receipt, School, Search, Settings, UserPlus, UserRound, Users, Wallet } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { PeopleView } from './components/PeoplePage'
import TodayPage from './components/TodayPage'
import { pendingLogs } from './lib/lessonLog'
import EventModal from './components/EventModal'
import EventPeek from './components/EventPeek'
import Toasts from './components/Toasts'
import { UpdateBanner } from './components/UpdatePanel'
import PayRemindersModal, { usePayReminders } from './components/PayReminders'
import Modal from './components/Modal'
import { ExamForm, TaskForm, newExam, newTask } from './components/TaskExamForms'
import type { CalEvent, Exam, Task } from './lib/types'
import { getData, isReady, takeLoadNotice, undoLast, useData } from './lib/store'
import { accentOf, applyAccent } from './lib/accent'
import { useScene } from './lib/useScene'
import { SADE_ACCENT, sceneSetting } from './lib/scenes'
import Landscape from './components/Landscape'
import SearchModal from './components/SearchModal'
import LockScreen from './components/LockScreen'
import { lastSeen, markSeen, needsPin } from './lib/lock'
import Intro from './components/Intro'
import { requestIntent } from './lib/intents'
import { maybeRemindBackup } from './lib/backupReminder'
import { applyWidgetActions } from './lib/widgetActions'
import { getPref, setPref, setPrefJson } from './lib/prefs'
import { showToast } from './lib/toast'
import { fromMinutes, nowHM, toMinutes, todayISO } from './lib/date'
import { onAppAction, setBackHandler, setSystemBars } from './lib/native'
import { syncSoon } from './lib/syncManager'
import SyncBadge from './components/SyncBadge'
import { syncNotifications } from './lib/notify'
import { NAV_LABEL, NAV_PARENT, SUB_TABS, navOrder, type NavTab } from './lib/nav'
import { MemoEditor } from './components/HomeExtras'
import { uid } from './lib/util'
import type { Memo } from './lib/types'
import type { PayTab } from './components/PaymentsPage'

// Açılışta yalnızca Bugün yüklenir; diğer sayfalar ilk açıldıklarında ayrı parçalar olarak gelir
const CalendarPage = lazy(() => import('./components/CalendarPage'))
const PeoplePage = lazy(() => import('./components/PeoplePage'))
const TasksPage = lazy(() => import('./components/TasksPage'))
const LessonBookPage = lazy(() => import('./components/LessonBookPage'))
const PaymentsPage = lazy(() => import('./components/PaymentsPage'))
const SummaryPage = lazy(() => import('./components/SummaryPage'))
const SettingsPage = lazy(() => import('./components/SettingsPage'))

export type Tab = NavTab | 'ayarlar'

const ICONS: Record<NavTab, LucideIcon> = { bugun: Home, takvim: CalendarDays, defter: NotebookPen, gorevler: ListTodo, ozel: Users, siniflar: School, kisisel: UserRound, odemeler: Wallet, ozet: BarChart3 }
const PEOPLE_VIEW: Partial<Record<Tab, PeopleView>> = { ozel: 'ogrenci', siniflar: 'sinif', kisisel: 'kisisel' }

/** Kayıtlı bir etkinliğe dokununca küçük kart, yeni etkinlik için form açılır */
export type OpenEvent = (ev: CalEvent | Partial<CalEvent>) => void

export default function App() {
  const data = useData()
  const [tab, setTab] = useState<Tab>('bugun')
  const [editing, setEditing] = useState<CalEvent | Partial<CalEvent> | null>(null)
  const [peek, setPeek] = useState<CalEvent | null>(null)
  const [task, setTask] = useState<Task | null>(null)
  const [exam, setExam] = useState<Exam | null>(null)
  const [fabOpen, setFabOpen] = useState(false)
  const [searching, setSearching] = useState(false)
  const [studentId, setStudentId] = useState<string | null>(null)
  const [classCode, setClassCode] = useState<string | null>(null)
  const [payPick, setPayPick] = useState(false)
  const [payTab, setPayTab] = useState<{ tab: PayTab; n: number } | null>(null)
  const [memo, setMemo] = useState<Memo | null>(null)
  const order = navOrder(data.settings)
  // Alt sekmeler (Sınıflar, Kişisel) menüde bağlı oldukları sayfayı seçili gösterir
  const navTab = tab === 'ayarlar' ? tab : NAV_PARENT[tab] ?? tab
  const bookCount = pendingLogs(data, todayISO(), nowHM(), 7).length
  const parent: NavTab | null = tab === 'ayarlar' ? null : NAV_PARENT[tab] ?? tab
  const subTabs = parent ? SUB_TABS[parent] : undefined
  const TABS = order.map((id) => ({ id, label: NAV_LABEL[id], short: NAV_LABEL[id], icon: ICONS[id] }))
  const goBills = (t: PayTab = 'gider') => {
    setPayTab({ tab: t, n: Date.now() })
    go('odemeler')
  }
  const [calDate, setCalDate] = useState<{ date: string; n: number } | null>(null)
  const [remindOpen, setRemindOpen] = useState(false)
  const reminders = usePayReminders()

  const openEvent: OpenEvent = (ev) => {
    const existing = 'id' in ev && ev.id ? data.events.find((e) => e.id === ev.id) : undefined
    if (existing) setPeek(existing)
    else setEditing(ev)
  }

  // Açılışta veriyle ilgili bir durum olduysa bildir
  useEffect(() => {
    const n = takeLoadNotice()
    if (n) showToast(n, [], 15000)
    // Hiçbir görevin kullanmadığı ek dosyalarını sessizce temizle (veri yüklendikten sonra, yalnızca görev varken)
    const t = setTimeout(() => {
      const d = getData()
      if (isReady() && !n && d.tasks.length) import('./lib/attachments').then((m) => m.cleanupAttachments(d))
    }, 20000)
    return () => clearTimeout(t)
  }, [])

  // Açılıştan kısa süre sonra diğer sayfaları arka planda hazırla (ilk geçişte bekleme olmasın)
  // Widget'ta tiklenen görevler: açılışta ve uygulama öne gelince işlenir
  useEffect(() => {
    const run = () => void applyWidgetActions()
    const t = setTimeout(run, 1200)
    const onVis = () => !document.hidden && run()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      clearTimeout(t)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  useEffect(() => {
    const b = setTimeout(maybeRemindBackup, 6000)
    const t = setTimeout(() => {
      void import('./components/CalendarPage')
      void import('./components/TasksPage')
      void import('./components/PeoplePage')
      void import('./components/LessonBookPage')
    }, 2500)
    return () => {
      clearTimeout(t)
      clearTimeout(b)
    }
  }, [])

  // Kenar menüsü varsayılan olarak dar; tercih bu cihazda saklanır
  const [rail, setRail] = useState(() => getPref<string>('side-wide', '0') !== '1')
  const toggleRail = () => {
    setPref('side-wide', rail ? '1' : '0')
    setRail(!rail)
  }

  // Tema ve yazı boyutu
  const scene = useScene()
  useEffect(() => {
    const root = document.documentElement
    const theme = scene?.dark ? 'dark' : data.settings.theme ?? 'system'
    if (theme === 'system') root.removeAttribute('data-theme')
    else root.setAttribute('data-theme', theme)
    root.style.fontSize = `${15 * (data.settings.fontScale ?? 1)}px`
    root.classList.toggle('big-text', (data.settings.fontScale ?? 1) > 1.05)
    // Manzaralı temada ana renk temadan gelir
    if (scene) root.setAttribute('data-scene', scene.id)
    else root.removeAttribute('data-scene')
    const sade = sceneSetting(data.settings.scene) === 'sade'
    if (sade) root.setAttribute('data-design', 'sade')
    else root.removeAttribute('data-design')
    applyAccent(scene ?? (sade ? SADE_ACCENT : data.settings.accent))
    // Android durum / gezinme çubukları sayfanın zemin rengini alır
    requestAnimationFrame(() => {
      const bg = getComputedStyle(document.body).backgroundColor
      const m = bg.match(/\d+(\.\d+)?/g)
      if (m && m.length >= 3) {
        const [r, g, b] = m.slice(0, 3).map(Number)
        const hex = '#' + [r, g, b].map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')
        setSystemBars(hex, 0.299 * r + 0.587 * g + 0.114 * b > 150)
      }
    })
    // Açılış ekranı bir sonraki açılışta bu temanın renkleriyle çizilsin
    const a = scene ?? (sade ? SADE_ACCENT : accentOf(data.settings.accent))
    setPrefJson('da-splash', { scene: scene?.id ?? (sade ? 'sade' : 'gunbatimi'), h: a.h, s: a.s, l: a.l, dark: theme === 'dark' ? true : theme === 'light' ? false : 'auto' })
  }, [data.settings.theme, data.settings.fontScale, data.settings.accent, data.settings.scene, scene])

  // Uygulama kilidi: seçilen süreden (varsayılan 15 dk) uzun kapalı / arka planda kaldıktan sonra PIN sorulur
  const [locked, setLocked] = useState(() => !!data.settings.lock && needsPin(lastSeen(), data.settings.lockAfter))
  // Kilit ekranı açıkken "son kullanım" yenilenmez (yoksa uygulamayı kapatıp açan biri PIN'i atlayabilirdi)
  const lockedRef = useRef(locked)
  lockedRef.current = locked
  // Ctrl+Z (Mac'te Cmd+Z): son değişikliği geri al. Yazı alanındayken tarayıcının kendi geri alması çalışır.
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== 'z') return
      const t = e.target as HTMLElement | null
      if (t && (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable)) return
      e.preventDefault()
      showToast(undoLast() ? 'Son değişiklik geri alındı' : 'Geri alınacak değişiklik yok', [], 2500)
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  useEffect(() => {
    let hiddenAt = 0
    const h = () => {
      const s = getData().settings
      if (document.hidden) {
        hiddenAt = Date.now()
        if (!lockedRef.current) markSeen()
      } else if (hiddenAt && s.lock && needsPin(hiddenAt, s.lockAfter)) setLocked(true)
    }
    const bye = () => {
      if (!lockedRef.current) markSeen()
    }
    document.addEventListener('visibilitychange', h)
    window.addEventListener('pagehide', bye)
    return () => {
      document.removeEventListener('visibilitychange', h)
      window.removeEventListener('pagehide', bye)
    }
  }, [])

  // Bildirimleri veri değiştikçe yeniden planla (Android)
  useEffect(() => {
    const t = setTimeout(() => syncNotifications(data), 1500)
    return () => clearTimeout(t)
  }, [data])

  // Geri hareketi için gezilen sekmeler
  const tabHistory = useRef<Tab[]>([])
  const go = (t: Tab) => {
    if (t !== tab) {
      tabHistory.current = [...tabHistory.current.filter((x) => x !== t), tab].slice(-10)
    }
    setTab(t)
    document.querySelector('.content')?.scrollTo({ top: 0 })
    // Açılan sayfa öteki cihazdaki son değişikliklerle güncel olsun
    syncSoon()
  }
  // Android geri hareketi: açık dosyayı kapat → önceki sekme → Bugün → (en sonda) uygulamadan çık
  useEffect(() => {
    setBackHandler(() => {
      if ((tab === 'ozel' && (studentId || payPick)) || (tab === 'siniflar' && classCode)) {
        setStudentId(null)
        setClassCode(null)
        setPayPick(false)
        return true
      }
      const prev = tabHistory.current.pop()
      if (prev && prev !== tab) {
        setTab(prev)
        return true
      }
      if (tab !== 'bugun') {
        setTab('bugun')
        return true
      }
      return false
    })
  })
  const newEvent = (date?: string, start?: string, end?: string) => {
    const s = Math.ceil(toMinutes(nowHM()) / 30) * 30
    setEditing({ date: date ?? todayISO(), start: start ?? fromMinutes(Math.min(s, 22 * 60)), end: end ?? fromMinutes(Math.min(s + 60, 23 * 60)) })
  }
  const goCalendar = (date?: string) => {
    if (date) setCalDate({ date, n: Date.now() })
    go('takvim')
  }
  const openStudent = (id: string) => {
    setStudentId(id)
    go('ozel')
  }
  const openClass = (code: string) => {
    setClassCode(code)
    go('siniflar')
  }

  // Simge kısayolları ve bildirime dokunma
  useEffect(
    () =>
      onAppAction((a) => {
        if (a.type === 'new-lesson') newEvent()
        else if (a.type === 'payment') {
          go('ozel')
          setStudentId(null)
          setPayPick(true)
        } else if (a.type === 'today') go('bugun')
        else if (a.type === 'task') setTask(newTask())
        else if (a.type === 'tasks') go('gorevler')
        else if (a.type === 'book') go('defter')
        else if (a.type === 'bills') goBills('gider')
        else if (a.type === 'student' && a.id) openStudent(a.id)
        else if ((a.type === 'wrap' || a.type === 'event') && a.id) {
          const ev = data.events.find((e) => e.id === a.id)
          if (ev) setPeek(ev)
        }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.events],
  )

  return (
    <div className={'app' + (rail ? ' rail' : '')}>
      <aside className="sidebar">
        <div className="brand">
          <img className="brand-logo" src="./icon.svg" alt="" width={40} height={40} />
          <div>
            <b>Ders Asistanı</b>
            <small>Öğretmen ajandası</small>
          </div>
        </div>
        <button className="btn primary create-btn" onClick={() => setFabOpen(true)} title="Yeni"><Plus size={20} /> <span>Yeni</span></button>
        <button className="btn ghost side-search" onClick={() => setSearching(true)} title="Ara"><Search size={17} /> <span>Ara…</span></button>
        <SyncBadge onClick={() => go('ayarlar')} />
        <nav className="side-nav">
          {TABS.map((t) => (
            <button key={t.id} className={navTab === t.id ? 'active' : ''} onClick={() => go(t.id)} title={t.label}>
              <t.icon size={19} strokeWidth={2} />
              <span>{t.label}</span>
              {t.id === 'odemeler' && reminders.length > 0 && <em className="nav-badge" aria-label={`${reminders.length} ödeme bekleniyor`}>{reminders.length}</em>}
              {t.id === 'ozel' && bookCount > 0 && <em className="nav-badge soft" aria-label={`${bookCount} ders kaydı bekliyor`}>{bookCount}</em>}
            </button>
          ))}
        </nav>
        <div className="spacer" />
        <nav className="side-nav">
          <button className={tab === 'ayarlar' ? 'active' : ''} onClick={() => go('ayarlar')} title="Ayarlar">
            <Settings size={19} strokeWidth={2} />
            <span>Ayarlar</span>
          </button>
        </nav>
        <button className="side-toggle" onClick={toggleRail} aria-label={rail ? 'Menüyü genişlet' : 'Menüyü daralt'} title={rail ? 'Menüyü genişlet' : 'Menüyü daralt'}>
          {rail ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
        </button>
        {scene && <div className="side-scene"><Landscape scene={scene} variant="side" /></div>}
      </aside>

      <main className="content">
        <div key={tab} className="page-anim">
        {tab === 'bugun' && <TodayPage openEvent={openEvent} goCalendar={goCalendar} goSettings={() => go('ayarlar')} onSearch={() => setSearching(true)} openTask={setTask} goBills={() => goBills('gider')} goTasks={() => go('gorevler')} onNewEvent={newEvent} onNewTask={() => setTask(newTask())} goReports={() => goBills('rapor')} reminderCount={reminders.length} onReminders={() => setRemindOpen(true)} onOpenExam={setExam} onAddExam={() => setExam(newExam())} goBook={() => go('defter')} />}
        <Suspense fallback={<div className="page-loading" aria-busy="true" />}>
        {subTabs && !(tab === 'ozel' && (studentId || payPick)) && !(tab === 'siniflar' && classCode) && <SubTabs value={tab} items={subTabs} onChange={go} />}
        {tab === 'gorevler' && <TasksPage onOpen={setTask} />}
        {tab === 'defter' && <LessonBookPage openEvent={openEvent} />}
        {tab === 'odemeler' && <PaymentsPage key={payTab?.n ?? 0} initial={payTab?.tab} openStudent={openStudent} />}
        {tab === 'takvim' && (
          <CalendarPage
            key={calDate?.n ?? 0}
            initialDate={calDate?.date}
            openEvent={openEvent}
            onAddExam={(date) => setExam(newExam({ date }))}
            onOpenTask={setTask}
            onOpenBills={() => goBills('gider')}
            onNewTask={() => setTask(newTask())}
            goTasks={() => go('gorevler')}
          />
        )}
        {PEOPLE_VIEW[tab] && (
          <PeoplePage
            key={tab}
            view={PEOPLE_VIEW[tab]!}
            openEvent={openEvent}
            selected={studentId}
            onSelect={setStudentId}
            classCode={classCode}
            onClass={setClassCode}
            payPick={payPick}
            onPayPickDone={() => setPayPick(false)}
            onAddExam={(x) => setExam(newExam(x))}
            onAddTask={(t) => setTask(newTask(t))}
            onOpenTask={setTask}
            onOpenExam={setExam}
            reminderCount={reminders.length}
            onReminders={() => setRemindOpen(true)}
          />
        )}
          {tab === 'ozet' && <SummaryPage mode="dersler" />}
          {tab === 'ayarlar' && <SettingsPage />}
        </Suspense>
        </div>
      </main>

      <nav className="bottom-nav">
        {TABS.map((t) => (
          <button key={t.id} className={navTab === t.id ? 'active' : ''} onClick={() => go(t.id)}>
            <span className="pill"><t.icon size={21} strokeWidth={navTab === t.id ? 2.4 : 2} />{t.id === 'odemeler' && reminders.length > 0 && <em className="nav-badge">{reminders.length}</em>}</span>
            <span className="lbl">{t.short}</span>
          </button>
        ))}
      </nav>
      {tab !== 'bugun' && (
        <button className={'top-profile only-mobile' + (tab === 'ayarlar' ? ' active' : '')} onClick={() => go('ayarlar')} aria-label="Ayarlar" title="Ayarlar">
          {(data.settings.userName ?? '').trim().charAt(0).toLocaleUpperCase('tr') || <Settings size={19} />}
        </button>
      )}
      {tab !== 'ayarlar' && (
        <button className="fab" onClick={() => setFabOpen(true)} aria-label="Yeni"><Plus size={26} /></button>
      )}

      {fabOpen && (
        <Modal title="Yeni ekle" onClose={() => setFabOpen(false)}>
          <div className="action-grid">
            <button onClick={() => { setFabOpen(false); newEvent() }}><CalendarPlus size={22} /><span>Ders / etkinlik</span></button>
            <button onClick={() => { setFabOpen(false); setTask(newTask()) }}><ListTodo size={22} /><span>Görev</span></button>
            <button onClick={() => { setFabOpen(false); setExam(newExam()) }}><GraduationCap size={22} /><span>Sınav / teslim</span></button>
            <button onClick={() => { setFabOpen(false); go('ozel'); setStudentId(null); setPayPick(true) }} disabled={!data.students.length}><Wallet size={22} /><span>Ödeme al</span></button>
            <button onClick={() => { setFabOpen(false); goBills('gider') }}><Receipt size={22} /><span>Gider öde</span></button>
            <button onClick={() => { setFabOpen(false); setMemo({ id: uid(), text: '', createdAt: Date.now() }) }}><FileText size={22} /><span>Not</span></button>
            <button onClick={() => { setFabOpen(false); setStudentId(null); setClassCode(null); requestIntent('new-student'); go('ozel') }}><UserPlus size={22} /><span>Öğrenci</span></button>
          </div>
        </Modal>
      )}
      {peek && (
        <EventPeek
          ev={peek}
          onClose={() => setPeek(null)}
          onEdit={(e) => {
            setPeek(null)
            setEditing(e)
          }}
          onOpenFile={(e) => {
            setPeek(null)
            if (e.studentId) openStudent(e.studentId)
            else if (e.groupCode) openClass(e.groupCode)
          }}
        />
      )}
      {editing && (
        <EventModal key={'id' in editing && editing.id ? editing.id : 'new-' + JSON.stringify(editing)} initial={editing} onClose={() => setEditing(null)} />
      )}
      {memo && <MemoEditor memo={memo} onClose={() => setMemo(null)} />}
      {task && <TaskForm initial={task} onClose={() => setTask(null)} />}
      {exam && <ExamForm initial={exam} onClose={() => setExam(null)} />}
      {searching && <SearchModal onClose={() => setSearching(false)} onStudent={openStudent} onClass={openClass} onTask={setTask} onExam={setExam} />}
      {remindOpen && <PayRemindersModal onClose={() => setRemindOpen(false)} onOpenStudent={openStudent} />}
      <Toasts />
      <UpdateBanner />
      {!data.settings.introSeen && data.events.length === 0 && data.students.length === 0 && (
        <Intro onDone={() => undefined} onImport={() => { requestIntent('import-schedule'); go('takvim') }} onStudent={() => { requestIntent('new-student'); go('ozel') }} onLogin={DEFAULT_SERVER ? () => { requestIntent('account'); go('ayarlar') } : undefined} />
      )}
      {locked && data.settings.lock && <LockScreen lock={data.settings.lock} onUnlock={() => { markSeen(); setLocked(false) }} />}
    </div>
  )
}

/** Bir menü sayfasının alt sekmeleri (ör. Öğrenciler → Özel ders / Kurum sınıfları) */
function SubTabs({ value, items, onChange }: { value: Tab; items: [Tab, string][]; onChange: (t: Tab) => void }) {
  return (
    <div className="subnav" role="tablist">
      {items.map(([t, l]) => (
        <button key={t} role="tab" aria-selected={value === t} className={value === t ? 'active' : ''} onClick={() => onChange(t)}>{l}</button>
      ))}
    </div>
  )
}
