import { getData } from './store'
import { addDays, todayISO } from './date'
import { downloadFile } from './native'
import { getPrefJson, setPrefJson } from './prefs'
import { showToast } from './toast'

interface ShareState {
  /** Son gönderilen ya da ertelenen gün */
  last?: string
  /** Bu tarihe kadar sorma */
  snooze?: string
  off?: boolean
}

export function backupShareState(): ShareState {
  return getPrefJson<ShareState>('backup-share', {})
}

export function setBackupReminder(on: boolean) {
  setPrefJson('backup-share', { ...backupShareState(), off: !on })
}

/** Yedeği oluşturup paylaşım ekranını açar (Drive, WhatsApp, e-posta…) */
export async function shareBackup() {
  const today = todayISO()
  await downloadFile(`ders-asistani-yedek-${today}.json`, JSON.stringify(getData()), 'application/json')
  setPrefJson('backup-share', { ...backupShareState(), last: today, snooze: undefined })
}

/**
 * Haftalık yedek hatırlatması: son gönderimden 7 gün geçtiyse bir kez sorar.
 * Otomatik yedek cihazda zaten alınıyor; bu, cihaz bozulursa diye dışarıya bir kopya içindir.
 */
export function maybeRemindBackup() {
  const s = backupShareState()
  const today = todayISO()
  if (s.off || (s.snooze && s.snooze > today)) return
  if (s.last && addDays(s.last, 7) > today) return
  if (!s.last) {
    // İlk açılışta hemen sormak yerine bir hafta sonra
    setPrefJson('backup-share', { ...s, last: today })
    return
  }
  if (!getData().events.length && !getData().students.length) return
  showToast('Haftalık yedek zamanı: bir kopyayı Drive\'a ya da kendinize gönderelim mi?', [
    { label: 'Gönder', run: () => void shareBackup() },
    { label: 'Sonra', run: () => setPrefJson('backup-share', { ...backupShareState(), snooze: addDays(todayISO(), 2) }) },
  ], 15000)
}
