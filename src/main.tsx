import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './styles/index.css'
import { getData, initStore } from './lib/store'
import { applyAccent } from './lib/accent'
import { isNative, setupBackButton } from './lib/native'
import { installErrorLogging } from './lib/errlog'
import ErrorBoundary from './components/ErrorBoundary'
import { confirmRunning, startAutoUpdate } from './lib/updater'
import { startSync } from './lib/syncManager'
import { webLocked } from './lib/webLock'
import { loadConfig } from './lib/sync'
import AccountGate from './components/AccountGate'
import { SADE_ACCENT } from './lib/scenes'

setupBackButton()

// iPhone paketi (ders-web.zip) yanlışlıkla sunucu klasörüne (api.…) açılırsa sunucu çalışmaz: uygulama açılmaz, uyarı gösterilir
const misplaced = !isNative && typeof location !== 'undefined' && /^api\./i.test(location.hostname)
if (misplaced) {
  document.getElementById('splash')?.remove()
  document.getElementById('root')!.innerHTML = '<main class="misplaced"><h1>Yanlış klasöre yüklenmiş</h1>'
    + '<p>Bu, iPhone uygulamasının paketi (ders-web.zip). Sunucu klasörüne (api) açıldığı için hesap sunucusu çalışmıyor.</p>'
    + '<ol><li>Hosting panelinde <b>api</b> klasörüne <b>ders-sunucu.zip</b> dosyasını yükleyip çıkartın (üzerine yazılsın).</li>'
    + '<li>iPhone paketini (ders-web.zip) yalnızca <b>app</b> alt alan adının klasörüne yükleyin.</li></ol></main>'
  throw new Error('Paket yanlış klasöre yüklenmiş')
}

// iPhone / web: çevrimdışı açılma ve kalıcı depolama (yalnızca HTTPS'te; Android uygulamasında gerekmez)
if (!isNative && location.protocol === 'https:' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => undefined)
  // Tarayıcı yer açmak için veriyi silmesin
  navigator.storage?.persist?.().catch(() => undefined)
}
applyAccent(getData().settings.accent)
const started = Date.now()
installErrorLogging()

// Kalıcı veri yüklenmeden ekran çizilmez; böylece boş veriyle üzerine yazma riski olmaz.
// (Yükleme takılırsa 3 sn sonra yine de açılır.)
// Web / iPhone sürümü kişiye özel: hesapla giriş yapılmamışsa yalnızca giriş ekranı açılır
const locked: Promise<boolean> = webLocked() ? loadConfig().then((c) => !c, () => true) : Promise.resolve(false)

Promise.race([initStore(), new Promise((r) => setTimeout(r, 3000))]).finally(async () => {
  const lockedNow = await locked
  if (lockedNow) {
    // Giriş ekranı Sade tasarımla açılır (kullanıcının tema seçimi girişten sonra gelir)
    document.documentElement.setAttribute('data-design', 'sade')
    applyAccent(SADE_ACCENT)
  }
  if (!lockedNow) applyAccent(getData().settings.accent)
  // Açılış ekranı en az kısa bir süre görünür, sonra yumuşakça kaybolur
  const splash = document.getElementById('splash')
  setTimeout(() => {
    splash?.classList.add('hide')
    setTimeout(() => splash?.remove(), 500)
  }, Math.max(0, 600 - (Date.now() - started)))
  // Arayüz sorunsuz açıldı: yeni güncelleme paketi onaylanır, sonra arka planda güncelleme aranır
  setTimeout(() => {
    confirmRunning()
    if (lockedNow) return
    startAutoUpdate()
    startSync()
  }, 4000)
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <ErrorBoundary>
        {lockedNow ? <AccountGate /> : <App />}
      </ErrorBoundary>
    </React.StrictMode>,
  )
})
