import type { Settings } from './types'

/** Soldaki menünün sayfaları (Ayarlar hariç; o her zaman en altta) */
export type NavTab = 'bugun' | 'takvim' | 'defter' | 'gorevler' | 'ozel' | 'siniflar' | 'kisisel' | 'odemeler' | 'ozet'

/** Menüdeki 5 ana bölüm. Sınıflar, Defter ve ders raporu "Öğrenciler"in; Kişisel "Görevler"in alt sekmesidir.
 *  Para (odemeler) gelir, gider, alacak ve para raporlarını bir arada tutar. */
const NAV_DEFAULT: NavTab[] = ['bugun', 'takvim', 'ozel', 'odemeler', 'gorevler']

/** Alt sekmelerin bağlı olduğu menü sayfası */
export const NAV_PARENT: Partial<Record<NavTab, NavTab>> = { siniflar: 'ozel', defter: 'ozel', ozet: 'ozel', kisisel: 'gorevler' }

/** Bir bölümün alt sekmeleri (sayfanın üstünde gösterilir) */
export const SUB_TABS: Partial<Record<NavTab, [NavTab, string][]>> = {
  ozel: [['ozel', 'Özel ders'], ['siniflar', 'Sınıflar'], ['defter', 'Defter'], ['ozet', 'Rapor']],
  gorevler: [['gorevler', 'Görevler'], ['kisisel', 'Kişisel']],
}

export const NAV_LABEL: Record<NavTab, string> = {
  bugun: 'Bugün',
  takvim: 'Takvim',
  defter: 'Defter',
  gorevler: 'Görevler',
  ozel: 'Öğrenciler',
  siniflar: 'Sınıflar',
  kisisel: 'Kişisel',
  odemeler: 'Para',
  ozet: 'Rapor',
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
