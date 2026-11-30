import type { AppData, CalEvent } from '../lib/types'
import { lessonName } from '../lib/store'

/** Takvim saat yüksekliği sınırları (yakınlaştırma) */
export const MIN_PX = 32
export const MAX_PX = 130

export function StatusMark({ e }: { e: CalEvent }) {
  if (e.status === 'done') return <span title="Yapıldı">✓ </span>
  if (e.status === 'cancelled') return <span title="İptal">✕ </span>
  if (e.status === 'postponed') return <span title="Ertelendi">↷ </span>
  return null
}

/** Takvim kutuları için kısa ad: sınıfın adı (yoksa kodu), öğrencinin adı ya da etkinlik başlığı */
export const shortTitle = (data: AppData, e: CalEvent): string => lessonName(data, e)
