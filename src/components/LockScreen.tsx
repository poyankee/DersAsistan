import { useEffect, useState } from 'react'
import { Delete, Lock } from 'lucide-react'
import { checkPin, type LockInfo } from '../lib/lock'

/** PIN ekranı: uygulama açılırken ve arka plandan dönünce gösterilir */
export default function LockScreen({ lock, onUnlock }: { lock: LockInfo; onUnlock: () => void }) {
  const [pin, setPin] = useState('')
  const [wrong, setWrong] = useState(false)
  const [help, setHelp] = useState(false)
  // Deneme sınırı: 5 yanlıştan sonra her yanlışta bekleme süresi artar (30 sn, 1 dk, 2 dk … en çok 15 dk).
  // Sayaç cihazda saklanır; uygulamayı kapatıp açmak süreyi sıfırlamaz.
  const [until, setUntil] = useState(() => lockState().until)
  const [now, setNow] = useState(Date.now())
  const waiting = until > now
  useEffect(() => {
    if (!waiting) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [waiting])

  const press = async (d: string) => {
    if (pin.length >= 4 || waiting) return
    const next = pin + d
    setPin(next)
    setWrong(false)
    if (next.length === 4) {
      if (await checkPin(lock, next)) {
        saveLockState({ fails: 0, until: 0 })
        onUnlock()
      } else {
        const st = lockState()
        const fails = st.fails + 1
        const wait = fails >= 5 ? Math.min(15 * 60_000, 30_000 * 2 ** (fails - 5)) : 0
        saveLockState({ fails, until: wait ? Date.now() + wait : 0 })
        if (wait) {
          setUntil(Date.now() + wait)
          setNow(Date.now())
        }
        navigator.vibrate?.(120)
        setWrong(true)
        setTimeout(() => setPin(''), 350)
      }
    }
  }

  return (
    <div className="lock-screen">
      <div className="lock-ico"><Lock size={28} /></div>
      <h2>Ders Asistanı</h2>
      <p className={wrong || waiting ? 'warn-text' : 'muted'}>{waiting ? `Çok fazla yanlış deneme. ${Math.ceil((until - now) / 1000)} sn sonra tekrar deneyin.` : wrong ? 'PIN yanlış' : 'PIN girin'}</p>
      <div className={'pin-dots' + (wrong ? ' shake' : '')}>
        {[0, 1, 2, 3].map((i) => <i key={i} className={i < pin.length ? 'on' : ''} />)}
      </div>
      <div className="keypad">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => <button key={d} onClick={() => press(d)} disabled={waiting}>{d}</button>)}
        <span />
        <button onClick={() => press('0')} disabled={waiting}>0</button>
        <button className="ghost" onClick={() => setPin(pin.slice(0, -1))} aria-label="Sil"><Delete size={22} /></button>
      </div>
      <button className="btn ghost small" onClick={() => setHelp((x) => !x)}>PIN'imi unuttum</button>
      {help && (
        <p className="muted small lock-help">
          PIN sıfırlanamaz. Uygulamayı silip yeniden kurun, ardından Ayarlar → Yedekten geri yükle ile
          telefonunuzun <b>Belgeler/DersAsistani</b> klasöründeki en son otomatik yedeği seçin.
        </p>
      )}
    </div>
  )
}

const LOCK_KEY = 'da-kilit-deneme'
function lockState(): { fails: number; until: number } {
  try {
    const v = JSON.parse(localStorage.getItem(LOCK_KEY) ?? '{}') as { fails?: number; until?: number }
    return { fails: Number(v.fails) || 0, until: Number(v.until) || 0 }
  } catch {
    return { fails: 0, until: 0 }
  }
}
function saveLockState(v: { fails: number; until: number }) {
  try {
    localStorage.setItem(LOCK_KEY, JSON.stringify(v))
  } catch {
    /* depolama dolu */
  }
}
