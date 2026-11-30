import type { Settings } from './types'

/** Soldaki menünün sayfaları (Ayarlar hariç; o her zaman en altta) */
export type NavTab = 'bugun' | 'takvim' | 'defter' | 'gorevler' | 'ozel' | 'siniflar' | 'kisisel' | 'odemeler' | 'ozet'

/** Menüdeki sayfalar. Sınıflar "Öğrenciler"in, Kişisel "Görevler"in alt sekmesidir. */
export const NAV_DEFAULT: NavTab[] = ['bugun', 'takvim', 'gorevler', 'ozel', 'defter', 'odemeler', 'ozet']

/** Alt sekmelerin bağlı olduğu menü sayfası */
export const NAV_PARENT: Partial<Record<NavTab, NavTab>> = { siniflar: 'ozel', kisisel: 'gorevler' }

export const NAV_LABEL: Record<NavTab, string> = {
  bugun: 'Bugün',
  takvim: 'Takvim',
  defter: 'Ders Defteri',
  gorevler: 'Görevler',
  ozel: 'Öğrenciler',
  siniflar: 'Sınıflar',
  kisisel: 'Kişisel',
  odemeler: 'Ödemeler',
  ozet: 'Raporlar',
}

/** Kullanıcının sıraladığı menü (yeni eklenen sayfalar sona eklenir; gizlenenler çıkarılır) */
export function navOrder(s: Settings, includeHidden = false): NavTab[] {
  const saved = (s.navOrder ?? []).filter((t): t is NavTab => (NAV_DEFAULT as string[]).includes(t))
  const order = [...saved]
  // Kayıtlı sırada olmayan (yeni) sayfalar varsayılandaki yerlerine yerleşir
  NAV_DEFAULT.forEach((t, i) => {
    if (order.includes(t)) return
    const prev = NAV_DEFAULT.slice(0, i).reverse().find((x) => order.includes(x))
    order.splice(prev ? order.indexOf(prev) + 1 : 0, 0, t)
  })
  if (includeHidden) return order
  const hidden = new Set(s.navHidden ?? [])
  // Bugün her zaman görünür
  return order.filter((t) => t === 'bugun' || !hidden.has(t))
}
