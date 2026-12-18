import { Capacitor, registerPlugin } from '@capacitor/core'

export const isNative = Capacitor.isNativePlatform()

/** Dosyayı web'de indirir; Android'de Paylaş menüsüyle kaydetme/gönderme sunar */
export async function downloadFile(name: string, content: string, type: string) {
  if (!isNative) {
    const blob = new Blob([content], { type })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    return
  }
  try {
    const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem')
    const { Share } = await import('@capacitor/share')
    const res = await Filesystem.writeFile({ path: name, data: content, directory: Directory.Cache, encoding: Encoding.UTF8 })
    await Share.share({ title: name, files: [res.uri], dialogTitle: 'Dosyayı kaydet veya gönder' })
  } catch (e) {
    const msg = (e as Error).message ?? ''
    if (!/cancel/i.test(msg)) alert('Dosya paylaşılamadı: ' + msg)
  }
}

/** WhatsApp gibi dış bağlantıları açar (Android'de ilgili uygulamada) */
export function openExternal(url: string) {
  if (isNative) window.location.href = url
  else window.open(url, '_blank', 'noopener')
}

interface WidgetBridgePlugin {
  refresh(): Promise<void>
  setSystemBars(o: { color: string; light: boolean }): Promise<void>
  takeActions(): Promise<{ actions: { type: string; id: string; at: number }[] }>
  print(o: { name: string; landscape?: boolean }): Promise<void>
}
let widgetBridge: WidgetBridgePlugin | null = null
let widgetTimer: ReturnType<typeof setTimeout> | undefined

/**
 * Sayfanın yazdırma görünümünü yazdırır / PDF yapar. Android'de sistemin yazdırma ekranı açılır
 * ("PDF olarak kaydet" seçilebilir); tarayıcıda normal yazdırma penceresi.
 */
export async function printPage(name: string, landscape = false) {
  if (!isNative) {
    window.print()
    return
  }
  if (!widgetBridge) widgetBridge = registerPlugin<WidgetBridgePlugin>('WidgetBridge')
  await widgetBridge.print({ name, landscape })
}

/** Ana ekran widget'ını kısa bir gecikmeyle yeniler (art arda kayıtlarda tek sefer) */
export function refreshWidget() {
  if (!isNative) return
  clearTimeout(widgetTimer)
  widgetTimer = setTimeout(() => {
    try {
      if (!widgetBridge) widgetBridge = registerPlugin<WidgetBridgePlugin>('WidgetBridge')
      widgetBridge.refresh().catch(() => undefined)
    } catch {
      /* widget yoksa sorun değil */
    }
  }, 800)
}

/**
 * Android'in üst (durum) ve alt (gezinme) çubuklarını uygulamanın rengine boyar.
 * Eski APK'larda bu yerel işlev yoktur; sessizce atlanır.
 */
export function setSystemBars(color: string, light: boolean) {
  if (!isNative) {
    // Web / iPhone: tarayıcı çubuğu ve Ana Ekran uygulamasının üst çubuğu temanın renginde
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color)
    return
  }
  try {
    if (!widgetBridge) widgetBridge = registerPlugin<WidgetBridgePlugin>('WidgetBridge')
    widgetBridge.setSystemBars({ color, light }).catch(() => undefined)
  } catch {
    /* önemsiz */
  }
}

/** Widget'tan yapılan işlemleri alır (ör. görev tamamlandı); eski APK'larda boş döner */
export async function takeWidgetActions(): Promise<{ type: string; id: string; at: number }[]> {
  if (!isNative) return []
  try {
    if (!widgetBridge) widgetBridge = registerPlugin<WidgetBridgePlugin>('WidgetBridge')
    return (await widgetBridge.takeActions()).actions ?? []
  } catch {
    return []
  }
}

let backHandler: (() => boolean) | null = null

/** Uygulama içi geri: işlediyse true döner (ör. önceki sekmeye dönüldü) */
export function setBackHandler(fn: (() => boolean) | null) {
  backHandler = fn
}

/** Geri tuşu / hareketi: açık pencere varsa kapat, sonra önceki ekrana dön, en sonda uygulamayı arka plana al */
export async function setupBackButton() {
  if (!isNative) return
  const { App } = await import('@capacitor/app')
  // Arka plana geçerken bekleyen kaydı hemen yaz
  App.addListener('pause', () => {
    import('./persist').then((m) => m.flush())
  })
  App.addListener('backButton', () => {
    if (document.querySelector('.modal')) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    } else if (!backHandler?.()) {
      App.minimizeApp()
    }
  })
}

/** Türkiye telefon numarasından WhatsApp bağlantısı */
export function waLink(phone: string, text?: string) {
  let p = phone.replace(/\D/g, '')
  if (p.startsWith('0')) p = '9' + p
  else if (p.length === 10) p = '90' + p
  return `https://wa.me/${p}${text ? '?text=' + encodeURIComponent(text) : ''}`
}

export type AppAction = { type: 'new-lesson' | 'payment' | 'today' | 'task' | 'tasks' | 'bills' | 'wrap' | 'student' | 'event' | 'book'; id?: string }

/** dersasistani://yeni-ders gibi bağlantıları eyleme çevirir */
export function parseActionUrl(url: string): AppAction | null {
  const m = url.match(/^dersasistani:\/\/([a-z-]+)(?:\/([^?#]+))?/i)
  if (!m) return null
  const map: Record<string, AppAction['type']> = { 'yeni-ders': 'new-lesson', odeme: 'payment', bugun: 'today', gorev: 'task', gorevler: 'tasks', odemelerim: 'bills', ders: 'wrap', ogrenci: 'student', defter: 'book' }
  const type = map[m[1].toLowerCase()]
  return type ? { type, id: m[2] ? decodeURIComponent(m[2]) : undefined } : null
}

let launchHandled = false

/** Simge kısayolları, derin bağlantılar ve bildirime dokunma → uygulama içi eylem */
export function onAppAction(cb: (a: AppAction) => void): () => void {
  if (!isNative) return () => undefined
  const subs: { remove: () => Promise<void> }[] = []
  let active = true
  ;(async () => {
    const { App } = await import('@capacitor/app')
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    if (!active) return
    if (!launchHandled) {
      launchHandled = true
      const launch = await App.getLaunchUrl()
      const a = launch?.url ? parseActionUrl(launch.url) : null
      if (a) cb(a)
    }
    subs.push(await App.addListener('appUrlOpen', (e) => {
      const a = parseActionUrl(e.url)
      if (a) cb(a)
    }))
    subs.push(await LocalNotifications.addListener('localNotificationActionPerformed', (e) => {
      const x = e.notification.extra as AppAction | undefined
      if (x?.type) cb(x.type === 'event' ? { type: 'today' } : x)
    }))
  })()
  return () => {
    active = false
    subs.forEach((s) => s.remove())
  }
}
