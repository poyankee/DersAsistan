/**
 * Bu cihaza özel küçük görünüm tercihleri (menü dar mı, takvim görünümü, sıralama…).
 * Veriden ayrıdır, eşitlenmez; okunamazsa varsayılan kullanılır.
 */
export type PrefKey =
  | 'side-wide' | 'cal-view' | 'cal-hour-px' | 'cal-layers' | 'cal-side'
  | 'task-sort' | 'task-cat' | 'da-splash' | 'backup-share' | 'home-more'

export function getPref<T extends string | number>(key: PrefKey, fallback: T): T {
  try {
    const v = localStorage.getItem(key)
    if (v === null) return fallback
    return (typeof fallback === 'number' ? Number(v) : v) as T
  } catch {
    return fallback
  }
}

export function setPref(key: PrefKey, v: string | number) {
  try {
    localStorage.setItem(key, String(v))
  } catch {
    /* tercih kaydedilemezse sorun değil */
  }
}

export function getPrefJson<T>(key: PrefKey, fallback: T): T {
  try {
    const v = localStorage.getItem(key)
    return v ? { ...fallback, ...JSON.parse(v) } : fallback
  } catch {
    return fallback
  }
}

export function setPrefJson(key: PrefKey, v: unknown) {
  setPref(key, JSON.stringify(v))
}
