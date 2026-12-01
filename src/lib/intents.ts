/**
 * Sayfalar arası tek seferlik istekler: ör. kurulumdan "Öğrenci ekle" deyince Öğrenciler sayfası
 * açılır açılmaz yeni öğrenci formunu gösterir. İstek okununca silinir.
 */
type Intent = 'new-student' | 'import-schedule' | 'account'
const pending = new Set<Intent>()

export function requestIntent(i: Intent) {
  pending.add(i)
}

export function takeIntent(i: Intent): boolean {
  return pending.delete(i)
}
