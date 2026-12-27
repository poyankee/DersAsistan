// Ekran görüntüsü karşılaştırması: ana sayfaları sabit veriyle çizer, e2e/baseline/ altındaki
// referanslarla piksel piksel karşılaştırır. Tasarım istemeden bozulursa fark görüntüsü üretir.
//   npm run build && npm run visual           → karşılaştır (fark varsa e2e/visual-out/ altına yazar)
//   npm run build && npm run visual -- --update → referansları yenile (bilinçli tasarım değişikliğinden sonra)
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import pixelmatch from 'pixelmatch'

const PORT = 4190
const BASE = `http://localhost:${PORT}/`
const UPDATE = process.argv.includes('--update')
const DIR = new URL('./baseline/', import.meta.url)
const OUT = new URL('./visual-out/', import.meta.url)
const LIMIT = 0.02 // piksellerin %2'sinden fazlası değiştiyse fark sayılır

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' })
process.on('exit', () => server.kill())
for (let i = 0; i < 50; i++) {
  try { if ((await fetch(BASE)).ok) break } catch { /* bekle */ }
  await new Promise((r) => setTimeout(r, 200))
}

const seed = () => {
  const d = JSON.parse(localStorage.getItem('ders-asistan-v1'))
  const mk = (id, date, start, end, kind, extra) => ({ id, date, start, end, kind, status: 'planned', title: extra.title ?? id, createdAt: 1, ...extra })
  d.groups = { '8-H': { code: '8-H', color: '#1e88e5' } }
  d.students = [{ id: 's1', name: 'Gül', grade: '8', fee: 600, active: true, color: '#43a047', createdAt: 1 }, { id: 's2', name: 'Emir', grade: 'KPSS', fee: 600, active: true, color: '#e53935', createdAt: 1 }]
  d.events = [mk('a', '2026-11-16', '09:00', '10:00', 'kurum', { groupCode: '8-H', topic: 'Kesirler' }), mk('b', '2026-11-16', '15:00', '16:00', 'ozel', { studentId: 's1' }), mk('c', '2026-11-18', '17:00', '18:00', 'ozel', { studentId: 's2' })]
  d.tasks = [{ id: 't1', title: 'Proje teslimi', due: '2026-12-10', done: false, createdAt: 1 }]
  d.settings.userName = 'Ayşe'
  d.savedAt = Date.now() + 1e6
  localStorage.setItem('ders-asistan-v1', JSON.stringify(d))
}

const shots = [['bugun', null], ['takvim', 'Takvim'], ['ogrenciler', 'Öğrenciler'], ['defter', 'Öğrenciler', 'Defter'], ['para', 'Para'], ['ayarlar', 'Ayarlar']]
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 860 } })
await page.clock.install({ time: new Date('2026-11-16T12:00:00') })
await page.goto(BASE)
await page.getByRole('button', { name: 'Başlayalım' }).click()
await page.evaluate(seed)
await page.reload()
await page.waitForSelector('.home-edit')
await page.evaluate(() => document.getElementById('splash')?.remove())
mkdirSync(DIR, { recursive: true })
mkdirSync(OUT, { recursive: true })
let failed = 0
for (const [name, nav, sub] of shots) {
  if (nav) await page.locator(`.side-nav button[title="${nav}"]`).first().click()
  if (sub) await page.locator('.subnav button', { hasText: sub }).click()
  await page.waitForTimeout(600)
  const buf = await page.screenshot({ animations: 'disabled' })
  const ref = new URL(`${name}.png`, DIR)
  if (UPDATE || !existsSync(ref)) {
    writeFileSync(ref, buf)
    console.log(`• ${name}: referans kaydedildi`)
    continue
  }
  const a = PNG.sync.read(readFileSync(ref))
  const b = PNG.sync.read(buf)
  if (a.width !== b.width || a.height !== b.height) {
    failed++
    console.log(`✗ ${name}: boyut farklı`)
    continue
  }
  const diff = new PNG({ width: a.width, height: a.height })
  const n = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: 0.15 })
  const ratio = n / (a.width * a.height)
  if (ratio > LIMIT) {
    failed++
    writeFileSync(new URL(`${name}-yeni.png`, OUT), buf)
    writeFileSync(new URL(`${name}-fark.png`, OUT), PNG.sync.write(diff))
    console.log(`✗ ${name}: %${(ratio * 100).toFixed(1)} farklı (e2e/visual-out/${name}-fark.png)`)
  } else console.log(`✓ ${name}: %${(ratio * 100).toFixed(2)} fark`)
}
await browser.close()
server.kill()
process.exit(failed ? 1 : 0)
