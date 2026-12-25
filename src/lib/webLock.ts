import { isNative } from './native'

/**
 * Web / iPhone sürümü kişiye özeldir: hesapla giriş yapılmadan uygulama açılmaz.
 * Android uygulamasında ve geliştirme/test için yerel adreste (localhost) kilit yoktur;
 * yerelde kilit denemek için localStorage'a "da-kilit-dene" = "1" yazılır.
 */
export function webLocked(): boolean {
  if (isNative || typeof location === 'undefined') return false
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)
  if (!local) return true
  try {
    return localStorage.getItem('da-kilit-dene') === '1'
  } catch {
    return false
  }
}

/** Web'de hesaptan çıkınca bu cihazdaki tüm veriler silinir (tarayıcı depolaması ve ek dosyalar) */
export async function wipeLocalData(): Promise<void> {
  const keepTest = (() => { try { return localStorage.getItem('da-kilit-dene') } catch { return null } })()
  try { localStorage.clear() } catch { /* yoksay */ }
  try { sessionStorage.clear() } catch { /* yoksay */ }
  if (keepTest) localStorage.setItem('da-kilit-dene', keepTest)
  try {
    const dbs = (await indexedDB.databases?.()) ?? []
    const names = new Set([...dbs.map((d) => d.name).filter(Boolean) as string[], 'ders-asistan-ekler'])
    await Promise.all([...names].map((n) => new Promise<void>((res) => {
      const r = indexedDB.deleteDatabase(n)
      r.onsuccess = r.onerror = r.onblocked = () => res()
    })))
  } catch { /* yoksay */ }
}
