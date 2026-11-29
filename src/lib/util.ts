export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}

export const PALETTE = [
  '#1a73e8', '#d50000', '#33b679', '#8e24aa', '#f4511e', '#039be5',
  '#e67c73', '#0b8043', '#3f51b5', '#f6bf26', '#7986cb', '#616161',
]

export function colorFor(key: string): string {
  let h = 0
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return PALETTE[h % PALETTE.length]
}

export function money(n: number, currency = '₺'): string {
  return `${n.toLocaleString('tr-TR', { maximumFractionDigits: 2 })} ${currency}`
}

export { downloadFile } from './native'

/** Öğrenci sınıfı seçenekleri; listede olmayan değerler "Diğer" ile yazılır */
export const GRADES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', 'Mezun', 'Üniversite hazırlık', 'LGS hazırlık', 'KPSS', 'DGS', 'ALES', 'YDS', 'Üniversite']

/** "8" → "8. sınıf"; diğerleri olduğu gibi */
export const gradeLabel = (g?: string) => (!g ? '' : /^\d+$/.test(g) ? `${g}. sınıf` : g)
