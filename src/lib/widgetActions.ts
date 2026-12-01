import { getData, isReady, saveTask } from './store'
import { takeWidgetActions } from './native'
import { showToast } from './toast'
import { todayISO } from './date'

/**
 * Widget'ta tiklenen görevleri uygular. Widget veri dosyalarına doğrudan yazmaz; isteği sıraya
 * bırakır, uygulama açılınca ya da öne gelince burada işlenir.
 */
export async function applyWidgetActions() {
  if (!isReady()) return
  const actions = await takeWidgetActions()
  const done: string[] = []
  for (const a of actions) {
    if (a.type !== 'task-done') continue
    const t = getData().tasks.find((x) => x.id === a.id)
    if (!t || t.done) continue
    saveTask({ ...t, done: true, doneAt: todayISO() })
    done.push(t.title)
  }
  if (done.length) showToast(done.length === 1 ? `Widget'tan tamamlandı: ${done[0]}` : `Widget'tan ${done.length} görev tamamlandı`)
}
