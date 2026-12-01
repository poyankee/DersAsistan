// Okunurluk ölçümü: her tema (açık/koyu) ve ana sayfalarda görünen yazıların zeminle karşıtlığı.
// WCAG eşiği: normal yazı 4.5:1, büyük/kalın yazı 3:1.   npm run build && npm run contrast
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
const PORT = 4191
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' })
process.on('exit', () => server.kill())
for (let i = 0; i < 50; i++) {
  try { if ((await fetch(`http://localhost:${PORT}/`)).ok) break } catch { /* bekle */ }
  await new Promise((r) => setTimeout(r, 200))
}
const browser = await chromium.launch()
const results = new Map()
for (const theme of ['dark', 'light']) for (const scene of ['gunbatimi', 'kis', 'gece', 'orman']) {
  if (scene === 'gece' && theme === 'light') continue
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await page.clock.install({ time: new Date('2026-11-16T12:00:00') })
  await page.goto(`http://localhost:${PORT}/`)
  await page.getByRole('button', { name: 'Başlayalım' }).click()
  await page.evaluate(([theme, scene]) => {
    const d = JSON.parse(localStorage.getItem('ders-asistan-v1'))
    const mk = (id, date, start, end, kind, extra) => ({ id, date, start, end, kind, status: 'planned', title: extra.title ?? id, createdAt: 1, ...extra })
    d.groups = { '8-H': { code: '8-H', color: '#1e88e5' } }
    d.students = [{ id: 's1', name: 'Gül', grade: '8', fee: 600, active: true, color: '#43a047', createdAt: 1 }]
    d.events = [mk('a', '2026-11-16', '09:00', '10:00', 'kurum', { groupCode: '8-H' }), mk('b', '2026-11-16', '15:00', '16:00', 'ozel', { studentId: 's1' }), mk('c', '2026-11-13', '15:00', '16:00', 'ozel', { studentId: 's1', status: 'cancelled' })]
    d.tasks = [{ id: 't1', title: 'Proje teslimi', due: '2026-12-10', done: false, createdAt: 1 }]
    d.settings.theme = theme; d.settings.scene = scene; d.settings.homeLayout = 2; d.settings.homeHidden = []
    d.savedAt = Date.now() + 1e6
    localStorage.setItem('ders-asistan-v1', JSON.stringify(d))
  }, [theme, scene])
  await page.reload(); await page.waitForSelector('.home-grid'); await page.evaluate(() => document.getElementById('splash')?.remove())
  for (const nav of [null, 'Takvim', 'Görevler', 'Öğrenciler', 'Ders Defteri', 'Ödemeler', 'Raporlar', 'Ayarlar']) {
    if (nav) await page.locator(`.side-nav button[title="${nav}"]`).first().click()
    await page.waitForTimeout(500)
    const bad = await page.evaluate(() => {
      const parse = (c) => { const m = c.match(/[\d.]+/g); if (!m) return null; const v = m.map(Number); if (c.startsWith('color(')) { const [r, g, b, a] = v; return a === undefined ? [r * 255, g * 255, b * 255] : [r * 255, g * 255, b * 255, a] } return v }
      const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
      const out = []
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
      const seen = new Set()
      while (walker.nextNode()) {
        const t = walker.currentNode
        if (!t.textContent.trim()) continue
        const el = t.parentElement
        if (!el || seen.has(el)) continue
        seen.add(el)
        const r = el.getBoundingClientRect()
        if (!r.width || r.bottom < 0 || r.top > innerHeight) continue
        const cs = getComputedStyle(el)
        if (cs.visibility === 'hidden' || +cs.opacity === 0) continue
        const fg = parse(cs.color)
        let bg = null, node = el, op = +cs.opacity
        while (node) {
          const s = getComputedStyle(node)
          op *= +s.opacity
          if (s.backgroundImage !== 'none' && !s.backgroundImage.startsWith('url')) { bg = 'grad'; break }
          const c = parse(s.backgroundColor)
          if (c && (c.length < 4 || c[3] > 0.6)) { bg = c; break }
          node = node.parentElement
        }
        if (!bg || bg === 'grad' || !fg) continue
        const a = fg.length > 3 ? fg[3] * op : op
        const mix = fg.slice(0, 3).map((v, i) => v * a + bg[i] * (1 - a))
        const L1 = lum(mix), L2 = lum(bg.slice(0, 3))
        const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)
        const size = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 600
        const need = size >= 24 || (bold && size >= 18.6) ? 3 : 4.5
        if (ratio < need) out.push({ cls: (el.className?.baseVal ?? el.className ?? '').toString().slice(0, 40), tag: el.tagName, text: t.textContent.trim().slice(0, 30), ratio: Math.round(ratio * 100) / 100, color: cs.color, bg: `rgb(${bg.slice(0, 3).join(',')})` })
      }
      return out
    })
    for (const b of bad) {
      const k = `${theme}|${b.tag}.${b.cls}`
      const v = results.get(k) ?? { ...b, n: 0, where: new Set() }
      v.n++; v.where.add(`${scene}:${nav ?? 'Bugün'}`); v.ratio = Math.min(v.ratio, b.ratio)
      results.set(k, v)
    }
  }
  await page.close()
}
await browser.close()
const list = [...results.entries()].sort((a, b) => a[1].ratio - b[1].ratio)
for (const [k, v] of list) console.log(v.ratio, k, JSON.stringify(v.text), v.color, 'on', v.bg, [...v.where].slice(0, 3).join(' '))
console.log(list.length ? `${list.length} düşük karşıtlık` : 'Tüm yazılar okunabilir (eşiklerin üstünde)')
server.kill()
