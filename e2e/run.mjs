// Uçtan uca testler: gerçek tarayıcıda ana akışlar. Çalıştırma: npm run build && npm run e2e
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execSync } from 'node:child_process'

const PORT = 4188
const BASE = `http://localhost:${PORT}/`
const FIXTURE = fileURLToPath(new URL('./fixtures/program.xls', import.meta.url))
const ICS = fileURLToPath(new URL('./fixtures/google.ics', import.meta.url))

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' })
const stop = () => server.kill()
process.on('exit', stop)

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(BASE)).ok) return
    } catch {
      /* henüz hazır değil */
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('Önizleme sunucusu başlamadı')
}

// Eşitleme testi için gerçek PHP sunucusu (PHP yoksa o test atlanır)
const SYNC_PORT = 4189
let php = null
let SYNC_DIR = ''
try {
  execSync('php -r "exit(in_array(\'sqlite\', PDO::getAvailableDrivers()) ? 0 : 1);"', { stdio: 'ignore' })
  const dir = mkdtempSync(join(tmpdir(), 'ders-sunucu-'))
  SYNC_DIR = dir
  cpSync(fileURLToPath(new URL('../server', import.meta.url)), dir, { recursive: true })
  writeFileSync(join(dir, 'ayarlar.php'), `<?php\n$DATA_DIR = ${JSON.stringify(join(dir, 'veri'))};\n$ALLOWED_ORIGINS[] = 'http://localhost:${PORT}';\n`)
  php = spawn('php', ['-S', `127.0.0.1:${SYNC_PORT}`, '-t', dir], { stdio: 'ignore' })
  process.on('exit', () => php?.kill())
} catch {
  php = null
}

const tests = []
const test = (name, fn) => tests.push({ name, fn })

async function open(browser) {
  const page = await browser.newPage({ viewport: { width: 1360, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  // Güvenlik politikasına (CSP) takılan her şey hata sayılır
  page.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) errors.push('CSP: ' + m.text()) })
  await page.clock.install({ time: new Date('2026-11-16T12:00:00') })
  await page.goto(BASE)
  await page.getByRole('button', { name: 'Başlayalım' }).click()
  // Sınıflar ve Kişisel artık alt sekme: önce bağlı oldukları sayfa, sonra sekme
  // Yeni düzen: 5 ana bölüm; Sınıflar, Defter ve ders raporu Öğrenciler'in, Kişisel Görevler'in alt sekmesi; Ödemeler artık Para
  const SUB = { Sınıflar: ['Öğrenciler', 'Sınıflar'], Kişisel: ['Görevler', 'Kişisel'], 'Ders Defteri': ['Öğrenciler', 'Defter'], Raporlar: ['Öğrenciler', 'Rapor'], Ödemeler: ['Para'] }
  const nav = async (label) => {
    if (label === 'Para raporu') {
      await page.locator('.side-nav button', { hasText: 'Para' }).first().click()
      await page.locator('.tabs-seg button', { hasText: 'Rapor' }).first().click()
      return
    }
    const [parent, sub] = SUB[label] ?? [label]
    await page.locator('.side-nav button', { hasText: parent }).first().click()
    if (sub) await page.locator('.subnav button', { hasText: sub }).click()
  }
  return { page, errors, nav }
}

async function importProgram(page, nav) {
  await nav('Takvim')
  await page.getByRole('button', { name: 'Diğer seçenekler' }).click()
  await page.getByRole('button', { name: /Kurum programını yükle/ }).click()
  await page.setInputFiles('.filepick input', FIXTURE)
  await page.waitForSelector('.import-summary')
}

test('kurum programı içe aktarılır, tekrar yüklenince kopya oluşmaz', async (browser) => {
  const { page, errors, nav } = await open(browser)
  await importProgram(page, nav)
  assert.match(await page.locator('.stats').innerText(), /6\s*dosyadaki ders saati\s*6\s*yeni eklenecek/)
  await page.locator('.modal-foot .btn.primary').click()
  await page.waitForSelector('.ev')
  assert.equal(await page.locator('.ev').count(), 4) // art arda saatler birleşir: A(2 saat), B, B(2 saat), A
  await importProgram(page, nav)
  assert.match(await page.locator('.stats').innerText(), /0\s*yeni eklenecek\s*6\s*zaten kayıtlı/)
  assert.equal(await page.locator('.modal-foot .btn.primary').isDisabled(), true)
  assert.deepEqual(errors, [])
})

test('öğrenci dosyası: ders kaydı, otomatik borç, ödeme; listede tutar görünmez', async (browser) => {
  const { page, errors, nav } = await open(browser)
  await nav('Öğrenciler')
  await page.getByRole('button', { name: /Öğrenci ekle/ }).click()
  await page.locator('.modal input').first().fill('Deneme Öğrenci')
  await page.locator('.modal input[type=number]').first().fill('750')
  await page.getByRole('button', { name: 'Kaydet' }).click()
  assert.equal((await page.locator('.cards').innerText()).includes('₺'), false)
  await page.locator('.card').first().click()
  await page.locator('.quick-entry textarea').fill('Üslü ifadeler')
  await page.locator('.quick-entry input[placeholder="ör. Test 7"]').fill('Test 3')
  await page.locator('.quick-entry .btn.primary').click()
  assert.match(await page.locator('.log-item').first().innerText(), /Bugün[\s\S]*Üslü ifadeler[\s\S]*Ödev: Test 3/)
  // aynı güne ikinci kayıt üzerine yazmaz
  await page.locator('.quick-entry textarea').fill('Ek alıştırma')
  await page.locator('.quick-entry .btn.primary').click()
  assert.equal(await page.locator('.log-item').count(), 1)
  assert.match(await page.locator('.log-item').first().innerText(), /Üslü ifadeler[\s\S]*Ek alıştırma/)
  // ders bitince (saat ilerleyince) borç yazılır
  await page.clock.setFixedTime(new Date('2026-11-16T20:00:00'))
  await page.locator('.tabs-seg button', { hasText: 'Ödeme' }).click()
  assert.match(await page.locator('.fin-banner').innerText(), /750 ₺ borç/)
  await page.getByRole('button', { name: /Ödeme al/ }).click()
  await page.locator('.modal .chip', { hasText: 'Tüm borç' }).click()
  await page.locator('.modal-foot .btn.primary').click()
  assert.match(await page.locator('.fin-banner').innerText(), /Hesap kapalı/)
  assert.deepEqual(errors, [])
})

test('takvimde sürükleyerek taşıma ve geri alma', async (browser) => {
  const { page, errors, nav } = await open(browser)
  await importProgram(page, nav)
  await page.locator('.modal-foot .btn.primary').click()
  const ev = page.locator('.ev[title*="11:40–12:20"]').first()
  await ev.scrollIntoViewIfNeeded()
  const box = await ev.boundingBox()
  const fri = await page.locator('.tg-col').nth(4).boundingBox()
  await page.mouse.move(box.x + 20, box.y + 8)
  await page.mouse.down()
  await page.mouse.move(box.x + 40, box.y + 20, { steps: 3 })
  await page.mouse.move(fri.x + 30, box.y + 8, { steps: 8 })
  await page.mouse.up()
  assert.match(await page.locator('.toast').first().innerText(), /taşındı: 20 Kas Cum 11:40–12:20/)
  assert.equal(await page.locator('.tg-col').nth(4).locator('.ev').count(), 1)
  await page.locator('.toast button', { hasText: 'Geri al' }).click()
  assert.equal(await page.locator('.tg-col').nth(4).locator('.ev').count(), 0)
  assert.deepEqual(errors, [])
})

test('sınıf dosyasına kayıt ve genel arama', async (browser) => {
  const { page, errors, nav } = await open(browser)
  await importProgram(page, nav)
  await page.locator('.modal-foot .btn.primary').click()
  await nav('Sınıflar')
  await page.locator('.card', { hasText: 'TEST-A' }).click()
  await page.locator('.quick-entry textarea').fill('Olasılığa giriş')
  await page.locator('.quick-entry .btn.primary').click()
  assert.match(await page.locator('.log-item').first().innerText(), /Olasılığa giriş/)
  await page.locator('.side-search').click()
  await page.locator('.search-box.big input').fill('olasil giris')
  await page.waitForSelector('.hit-list li')
  assert.match(await page.locator('.hit-list').innerText(), /Olasılığa giriş[\s\S]*16\.11\.2026/)
  assert.deepEqual(errors, [])
})

test('veri sayfa yenilenince korunur; bozuk kayıt açılışı engellemez', async (browser) => {
  const { page, errors, nav } = await open(browser)
  await importProgram(page, nav)
  await page.locator('.modal-foot .btn.primary').click()
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('ders-asistan-v1'))
    d.events.push({ id: 'bozuk', kind: 'kurum', date: 'yanlış', start: '09:00', end: '10:00' })
    localStorage.setItem('ders-asistan-v1', JSON.stringify(d))
  })
  await page.reload()
  await nav('Takvim')
  await page.waitForSelector('.ev')
  assert.equal(await page.locator('.ev').count(), 4)
  assert.deepEqual(errors, [])
})

test('Google Takvim yedeği içe aktarılır, tekrar yüklenince kopya oluşmaz', async (browser) => {
  const { page, errors, nav } = await open(browser)
  const load = async () => {
    await nav('Takvim')
    await page.getByRole('button', { name: 'Diğer seçenekler' }).click()
    await page.getByRole('button', { name: /Google Takvim'den içe aktar/ }).click()
    await page.setInputFiles('.filepick input', ICS)
    await page.waitForSelector('.ics-cals')
  }
  await load()
  assert.match(await page.locator('.ics-cals').innerText(), /Yüksek lisans[\s\S]*4 yeni/)
  await page.locator('.modal-foot .btn.primary').click()
  await page.waitForSelector('.ev')
  assert.match(await page.locator('.calendar-page').innerText(), /Seminer dersi[\s\S]*Danışman görüşmesi|Danışman görüşmesi[\s\S]*Seminer dersi/)
  await load()
  assert.match(await page.locator('.ics-cals').innerText(), /0 yeni · 4 zaten var/)
  assert.equal(await page.locator('.modal-foot .btn.primary').isDisabled(), true)
  assert.deepEqual(errors, [])
})

test('Görevler sekmesi ve Ödemelerim', async (browser) => {
  const { page, errors, nav } = await open(browser)
  await nav('Görevler')
  await page.locator('.todo-add input').first().fill('Yazılıları oku')
  await page.keyboard.press('Enter')
  assert.match(await page.locator('.page').innerText(), /Yazılıları oku/)
  await nav('Ödemeler')
  await page.locator('.tabs-seg button', { hasText: 'Giderler' }).click()
  await page.locator('.bills .btn.primary', { hasText: 'Ödeme kalemi' }).click()
  await page.locator('.modal input').first().fill('İş Bankası kredi kartı')
  await page.locator('.modal input[type=number]').nth(0).fill('20')
  await page.locator('.modal input[type=number]').nth(1).fill('4500')
  await page.locator('.modal-foot .btn.primary').click()
  assert.match(await page.locator('.bill-list').innerText(), /İş Bankası kredi kartı[\s\S]*20\.11\.2026/)
  await page.locator('.bill-check').first().click()
  await page.waitForSelector('.bill-check.on')
  assert.match(await page.locator('.bills .kpis').innerText(), /Ödenen\s*4\.500/)
  await page.locator('.bills .seg button', { hasText: 'Toplu görünüm' }).click()
  assert.match(await page.locator('.bill-table').innerText(), /İş Bankası kredi kartı/)
  assert.deepEqual(errors, [])
})

test('ay görünümünde güne dokununca yan panel, Güne git gün görünümünü açar', async (browser) => {
  const { page, errors, nav } = await open(browser)
  await importProgram(page, nav)
  await page.locator('.modal-foot .btn.primary').click()
  await page.locator('.cal-views button, .seg button', { hasText: /^Ay$/ }).first().click()
  await page.waitForSelector('.day-panel')
  await page.getByRole('button', { name: 'Güne git' }).click()
  await page.waitForSelector('.ev')
  assert.equal(await page.locator('.day-panel').count(), 0)
  assert.deepEqual(errors, [])
})

test('görevler: yeni görev üstte, kategori filtresi, alt adımlar, yazarken liste yeniden oluşmaz', async (browser) => {
  const { page, errors, nav } = await open(browser)
  await nav('Görevler')
  const add = async (t) => {
    await page.locator('.todo-add input').first().fill(t)
    await page.keyboard.press('Enter')
  }
  await add('Birinci görev')
  await page.clock.runFor(1000)
  await add('İkinci görev')
  assert.deepEqual(await page.locator('.todo-list .todo-text > span').allInnerTexts(), ['İkinci görev', 'Birinci görev'])
  // Yazarken mevcut satırlar yerinde kalır (yeniden oluşturulmaz)
  await page.locator('.todo-list li').first().evaluate((el) => (el.dataset.mark = '1'))
  await page.locator('.todo-add input').first().type('abc')
  assert.equal(await page.locator('.todo-list li[data-mark="1"]').count(), 1)
  await page.locator('.todo-add input').first().fill('')
  // Kategori filtresi
  await page.locator('.cat-chip', { hasText: 'Yüksek lisans' }).click()
  assert.equal(await page.locator('.todo-list li').count(), 0)
  await add('Tez taslağı')
  assert.deepEqual(await page.locator('.todo-list .todo-text > span').allInnerTexts(), ['Tez taslağı'])
  await page.locator('.cat-chip', { hasText: 'Tümü' }).click()
  assert.equal(await page.locator('.todo-list li').count(), 3)
  // Alt adım
  await page.locator('.todo-text', { hasText: 'Tez taslağı' }).click()
  await page.locator('.step-add input').fill('Giriş bölümü')
  await page.keyboard.press('Enter')
  await page.locator('.modal-foot .btn.primary').click()
  assert.match(await page.locator('.todo-list li', { hasText: 'Tez taslağı' }).innerText(), /0\/1/)
  // Sıralama: A → Z
  await page.locator('.todo-sort select').selectOption('az')
  assert.deepEqual(await page.locator('.todo-list .todo-text > span').allInnerTexts(), ['Birinci görev', 'İkinci görev', 'Tez taslağı'])
  assert.deepEqual(errors, [])
})

test('takvimi yazdırma / PDF ekranı haftanın derslerini gösterir', async (browser) => {
  const { page, errors, nav } = await open(browser)
  await importProgram(page, nav)
  await page.locator('.modal-foot .btn.primary').click()
  await page.getByRole('button', { name: 'Diğer seçenekler' }).click()
  await page.getByRole('button', { name: /PDF olarak al/ }).click()
  await page.waitForSelector('.print-page')
  assert.match(await page.locator('.print-page').innerText(), /Haftalık program[\s\S]*TEST-A[\s\S]*TEST-B/)
  await page.locator('.ps-bar .inline-seg button', { hasText: 'Ay' }).click()
  assert.match(await page.locator('.print-page').innerText(), /Aylık program[\s\S]*Kasım 2026/)
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('.print-sheet').count(), 0)
  assert.deepEqual(errors, [])
})

test('iki cihaz kendi sunucu üzerinden eşitlenir (şifreli)', async (browser) => {
  if (!php) {
    console.log('  (PHP yok, eşitleme testi atlandı)')
    return
  }
  const srv = `http://127.0.0.1:${SYNC_PORT}`
  const connectDevice = async (newAccount, name) => {
    const d = await open(browser)
    await d.nav('Ayarlar')
    await d.page.locator('.sn-item', { hasText: 'Hesap ve yedek' }).click()
    const panel = d.page.locator('.panel', { has: d.page.locator('h3', { hasText: 'eşitleme (telefon' }) })
    const other = panel.getByRole('button', { name: 'Başka bir sunucu kullan' })
    if (await other.count()) await other.click()
    await panel.locator('.field', { hasText: 'Sunucu adresi' }).locator('input').fill(srv)
    // "Hesap oluştur" yalnızca hesabı olmayan (yeni kurulan) sunucuda görünür; kurulu sunucuda yoktur
    if (newAccount) await panel.getByRole('tab', { name: 'Hesap oluştur' }).click()
    else { await d.page.waitForTimeout(1500); assert.equal(await panel.getByRole('tab', { name: 'Hesap oluştur' }).count(), 0) }
    await panel.locator('.field', { hasText: 'Kullanıcı adı' }).locator('input').fill('ogretmen')
    await panel.locator('.field', { hasText: 'Bu cihazın adı' }).locator('input').fill(name)
    const pw = panel.locator('input[type=password]')
    await pw.nth(0).fill('cok-gizli-parola')
    if (newAccount) {
      await pw.nth(1).fill('cok-gizli-parola')
      await fetch(`${srv}/api.php`)
      const kod = /\n([A-Z2-9]{12})\n/.exec(readFileSync(join(SYNC_DIR, 'veri', 'KURULUM-KODU.txt'), 'utf8'))[1]
      await panel.locator('.field', { hasText: 'kurulum kodu' }).locator('input').fill(kod)
    }
    await panel.getByRole('button', { name: newAccount ? 'Hesap oluştur' : 'Giriş yap', exact: true }).last().click()
    if (newAccount) {
      // Kurtarma anahtarı bir kez gösterilir; "yazdım" onayı olmadan devam edilemez
      const err = panel.locator('.error')
      await Promise.race([d.page.locator('.recovery-key').waitFor({ timeout: 30000 }), err.waitFor({ timeout: 30000 }).then(async () => { throw new Error(await err.innerText()) })])
      const modal = d.page.locator('.modal', { hasText: 'Kurtarma anahtarınız' })
      const key = await modal.locator('.recovery-key').innerText()
      assert.match(key, /^[A-Z2-9]{4}(-[A-Z2-9]{4}){5}$/)
      assert.ok(await modal.getByRole('button', { name: 'Devam' }).isDisabled())
      await modal.locator('input[type=checkbox]').check()
      await modal.getByRole('button', { name: 'Devam' }).click()
    }
    await panel.locator('.sync-status', { hasText: 'Eşitlendi' }).waitFor({ timeout: 20000 })
    return d
  }
  const addTask = async (d, title) => {
    await d.nav('Görevler')
    await d.page.locator('.todo-add input').first().fill(title)
    await d.page.keyboard.press('Enter')
  }
  const syncAndOpenTasks = async (d) => {
    await d.nav('Ayarlar')
    await d.page.locator('.sn-item', { hasText: 'Hesap ve yedek' }).click()
    const panel = d.page.locator('.panel', { has: d.page.locator('h3', { hasText: 'eşitleme (telefon' }) })
    await panel.getByRole('button', { name: 'Şimdi eşitle' }).click()
    await panel.locator('.sync-status', { hasText: 'Eşitlendi' }).waitFor({ timeout: 20000 })
    await d.nav('Görevler')
    return d.page.locator('.todo-list').innerText().catch(() => '')
  }

  const phone = await connectDevice(true, 'Telefon')
  await addTask(phone, 'Telefondan görev')
  await syncAndOpenTasks(phone)

  const tablet = await connectDevice(false, 'Tablet')
  assert.match(await syncAndOpenTasks(tablet), /Telefondan görev/)
  await addTask(tablet, 'Tabletten görev')
  await syncAndOpenTasks(tablet)
  const onPhone = await syncAndOpenTasks(phone)
  assert.match(onPhone, /Tabletten görev/)
  assert.match(onPhone, /Telefondan görev/)

  // Silme de eşitlenir
  await phone.page.locator('.todo-text', { hasText: 'Telefondan görev' }).click()
  await phone.page.locator('.modal-foot .btn.danger').click()
  await syncAndOpenTasks(phone)
  const t = await syncAndOpenTasks(tablet)
  assert.doesNotMatch(t, /Telefondan görev/)
  assert.match(t, /Tabletten görev/)

  // Sunucuda içerik şifreli durur: görev adları veritabanı dosyalarında geçmez
  const vdir = join(SYNC_DIR, 'veri')
  const blob = readdirSync(vdir).filter((f) => f.startsWith('ders-')).map((f) => readFileSync(join(vdir, f)).toString('latin1')).join('')
  assert.ok(blob.length > 0)
  assert.ok(!blob.includes('Tabletten') && !blob.includes('Telefondan'), 'sunucuda düz metin bulundu')
  assert.deepEqual(phone.errors, [])
  assert.deepEqual(tablet.errors, [])
})

// Hazır veri: bugün (16.11.2026 12:00) yapılmış ve ödenmemiş bir özel ders
async function seed(page, extra = {}) {
  await page.evaluate((extra) => {
    const d = JSON.parse(localStorage.getItem('ders-asistan-v1'))
    const now = Date.now()
    d.settings.userName = 'Ayşe'
    // Testlerde tüm ana sayfa kartları açık
    d.settings.homeLayout = 2
    d.settings.homeHidden = []
    d.students = [{ id: 's1', name: 'Gül', fee: 600, active: true, payWhen: 'ders', color: '#43a047', createdAt: now }]
    d.events = [
      { id: 'g1', kind: 'ozel', studentId: 's1', date: '2026-11-16', start: '09:00', end: '10:00', title: 'Gül', status: 'planned', fee: 600, createdAt: now },
      { id: 'g2', kind: 'ozel', studentId: 's1', date: '2026-11-16', start: '15:00', end: '16:00', title: 'Gül', status: 'planned', fee: 600, createdAt: now },
    ]
    Object.assign(d, extra)
    localStorage.setItem('ders-asistan-v1', JSON.stringify(d))
  }, extra)
  await page.reload()
}

// Ana sayfadaki "Diğer kartlar" bölümünü açar (sıradaki ders, çizelge, ders defteri ve görevler dışındaki kartlar)
const openMore = async (page) => {
  await page.waitForSelector('.home-edit')
  if (await page.locator('.home-more[aria-expanded="false"]').count()) await page.locator('.home-more').click()
}

test('ana sayfa: selamlama, günün dersleri, sıradaki ders, not ekleme', async (browser) => {
  const { page, errors } = await open(browser)
  await seed(page)
  await page.waitForSelector('.home-edit')
  assert.match(await page.locator('.home-hello h1').innerText(), /Günaydın|İyi günler/)
  assert.match(await page.locator('.home-hello h1').innerText(), /Ayşe/)
  assert.equal(await page.locator('.day-tl .dt-ev').count(), 2)
  assert.match(await page.locator('.next-card').innerText(), /Sıradaki Ders[\s\S]*Gül[\s\S]*15:00/)
  // Not ekle
  await openMore(page)
  await page.locator('.quick-grid button', { hasText: 'Not Ekle' }).click()
  await page.locator('.memo-input').fill('Deneme sınavı soruları hazırlanacak')
  await page.locator('.modal-foot .btn.primary').click()
  assert.match(await page.locator('.memo-list').innerText(), /Deneme sınavı soruları/)
  // Önceki güne geçince o günün dersleri
  await page.getByRole('button', { name: 'Önceki gün' }).click()
  assert.match(await page.locator('.lessons-card').innerText(), /ders yok/)
  assert.deepEqual(errors, [])
})

test('ödeme hatırlatıcısı: menü baloncuğu, alındı işaretleme, sonra', async (browser) => {
  const { page, errors, nav } = await open(browser)
  await seed(page, { events: [
    { id: 'g0', kind: 'ozel', studentId: 's1', date: '2026-11-12', start: '09:00', end: '10:00', title: 'Gül', status: 'planned', fee: 600, createdAt: 1 },
    { id: 'g1', kind: 'ozel', studentId: 's1', date: '2026-11-16', start: '09:00', end: '10:00', title: 'Gül', status: 'planned', fee: 600, createdAt: 1 },
  ] })
  assert.equal(await page.locator('.side-nav .nav-badge:not(.soft)').innerText(), '2')
  await nav('Öğrenciler')
  // Liste ekranında tutar görünmez, yalnızca sayı
  const banner = await page.locator('.remind-banner').innerText()
  assert.match(banner, /2 dersin ödemesi bekleniyor/)
  assert.ok(!banner.includes('₺'))
  await page.locator('.remind-banner').click()
  await page.locator('.remind-list li').first().getByRole('button', { name: /Alındı/ }).click()
  await page.locator('.remind-list li').first().getByRole('button', { name: /Sonra/ }).click()
  assert.match(await page.locator('.modal').innerText(), /Bekleyen ödeme yok/)
  assert.equal(await page.locator('.side-nav .nav-badge:not(.soft)').count(), 0)
  const pays = await page.evaluate(() => JSON.parse(localStorage.getItem('ders-asistan-v1')).payments)
  assert.equal(pays.length, 1)
  assert.equal(pays[0].amount, 600)
  assert.equal(pays[0].eventId, 'g1')
  assert.deepEqual(errors, [])
})

test('öğrenci dosyası: notlar ders kayıtlarında görünmez, Notlar sekmesinde görünür', async (browser) => {
  const { page, errors, nav } = await open(browser)
  await seed(page, { notes: [{ id: 'n1', studentId: 's1', date: '2026-11-10', text: 'Veliyle görüşüldü', createdAt: 1 }] })
  await nav('Öğrenciler')
  await page.locator('.card', { hasText: 'Gül' }).click()
  await page.locator('.quick-entry textarea').fill('Türev giriş')
  await page.locator('.quick-entry .btn.primary').click()
  const lessons = await page.locator('.log-list').innerText()
  assert.match(lessons, /Türev giriş/)
  assert.doesNotMatch(lessons, /Veliyle görüşüldü/)
  await page.locator('.tabs-seg button', { hasText: 'Notlar' }).click()
  const notes = await page.locator('.log-list').innerText()
  assert.match(notes, /Veliyle görüşüldü/)
  assert.doesNotMatch(notes, /Türev giriş/)
  assert.deepEqual(errors, [])
})

test('Gelirlerim: kurumdan iki ödeme (5\'i ve 15\'i), gelir–gider raporu; puantaj yok', async (browser) => {
  const { page, errors, nav } = await open(browser)
  await nav('Ödemeler')
  await page.locator('.tabs-seg button', { hasText: 'Gelirler' }).click()
  await page.locator('.bills .chip', { hasText: 'Kurum ek ders ücreti' }).click()
  await page.locator('.modal-foot .btn.primary').click()
  for (const [amount, day] of [['1200', '05'], ['300', '15']]) {
    await page.locator('.bill-main').first().click()
    await page.locator('.modal .amount-field input').fill(amount)
    await page.locator('.modal .date-input input, .modal input[inputmode="numeric"]').first().fill(`${day}.11.2026`, { timeout: 1500 }).catch(() => undefined)
    await page.locator('.modal-foot .btn.primary').click()
  }
  assert.match(await page.locator('.bills .kpis').innerText(), /Alınan\s*1\.500/)
  await nav('Para raporu')
  assert.equal(await page.locator('.tabs-seg button', { hasText: 'Puantaj' }).count(), 0)
  await page.locator('.tabs-seg button', { hasText: 'Gelir – gider' }).click()
  assert.match(await page.locator('.bill-table').first().innerText(), /Gelirlerim[\s\S]*1\.500/)
  assert.deepEqual(errors, [])
})

test('Ödemelerim: 2 ayda bir ödenen kalem yalnızca o aylarda görünür', async (browser) => {
  const { page, errors, nav } = await open(browser)
  await nav('Ödemeler')
  await page.locator('.bills .chip', { hasText: 'Doğalgaz' }).click()
  assert.equal(await page.locator('.modal .chip.sel', { hasText: '2 ayda bir' }).count(), 1)
  await page.locator('.modal-foot .btn.primary').click()
  assert.match(await page.locator('.bill-list').innerText(), /Doğalgaz[\s\S]*2 ayda bir/)
  await page.getByRole('button', { name: 'Sonraki ay' }).click()
  assert.match(await page.locator('.bills').innerText(), /Bu ay için kalem yok/)
  await page.getByRole('button', { name: 'Sonraki ay' }).click()
  assert.match(await page.locator('.bill-list').innerText(), /Doğalgaz/)
  assert.deepEqual(errors, [])
})

test('menü: Sınıflar ve Kişisel alt sekme; sıralama ve gizleme ayardan değişir', async (browser) => {
  const { page, errors, nav } = await open(browser)
  const labels = async () => page.locator('.sidebar .side-nav').first().locator('button span').evaluateAll((els) => els.map((e) => e.textContent))
  assert.deepEqual(await labels(), ['Bugün', 'Takvim', 'Öğrenciler', 'Para', 'Görevler'])
  await nav('Ayarlar')
  await page.locator('.sn-item', { hasText: 'Görünüm' }).click()
  await page.getByRole('button', { name: 'Para yukarı' }).click()
  await page.getByRole('button', { name: 'Para yukarı' }).click()
  await page.locator('.menu-order').first().locator('li', { hasText: 'Takvim' }).locator('input[type=checkbox]').uncheck()
  assert.deepEqual(await labels(), ['Bugün', 'Para', 'Öğrenciler', 'Görevler'])
  // Kişisel sekmesinden kategori ekleme
  await nav('Kişisel')
  page.once('dialog', (d) => d.accept('Spor'))
  await page.getByRole('button', { name: /Kategori ekle/ }).click()
  assert.match(await page.locator('.page').innerText(), /Spor/)
  assert.deepEqual(errors, [])
})

test('Sınıflar: elle sınıf ekleme, etüt girişi; ders sayıları raporu', async (browser) => {
  const { page, errors, nav } = await open(browser)
  await nav('Sınıflar')
  await page.getByRole('button', { name: /Sınıf ekle/ }).click()
  await page.locator('.modal input').first().fill('Etüt-1')
  await page.locator('.modal-foot .btn.primary').click()
  await page.waitForSelector('.profile-head, .page')
  await nav('Takvim')
  await page.locator('.tg-col').nth(0).click({ position: { x: 20, y: 400 } })
  await page.locator('.modal .seg button', { hasText: 'Kurum dersi' }).click()
  await page.locator('.modal .seg button', { hasText: 'Etüt' }).click()
  await page.locator('.modal select').first().selectOption('Etüt-1')
  await page.locator('.modal-foot .btn.primary').click()
  assert.match(await page.locator('.tg-col').nth(0).innerText(), /Etüt-1/)
  await nav('Raporlar')
  assert.match(await page.locator('.page').innerText(), /Kurum sınıfları[\s\S]*Etüt-1/)
  assert.deepEqual(errors, [])
})

test('iptal edilen ders takvimde yer kaplamaz', async (browser) => {
  const { page, errors, nav } = await open(browser)
  await importProgram(page, nav)
  await page.locator('.modal-foot .btn.primary').click()
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('ders-asistan-v1'))
    d.events[0].status = 'cancelled'
    localStorage.setItem('ders-asistan-v1', JSON.stringify(d))
  })
  await page.reload()
  await nav('Takvim')
  await page.waitForSelector('.ev-off')
  assert.equal(await page.locator('.ev-off').count(), 1)
  assert.equal(await page.locator('.ev-off').evaluate((el) => getComputedStyle(el).pointerEvents), 'none')
  await page.locator('.ev-off-chip').click()
  assert.match(await page.locator('.modal').innerText(), /İptal|iptal/)
  assert.deepEqual(errors, [])
})

test('haftalık görünümde ders kenara sürüklenip bekletilince önceki haftaya geçer', async (browser) => {
  const { page, errors, nav } = await open(browser)
  await importProgram(page, nav)
  await page.locator('.modal-foot .btn.primary').click()
  await page.waitForSelector('.ev')
  const ev = page.locator('.tg-col').nth(0).locator('.ev').first()
  await ev.scrollIntoViewIfNeeded()
  const box = await ev.boundingBox()
  const col0 = await page.locator('.tg-col').nth(0).boundingBox()
  const y = box.y + 10
  await page.mouse.move(box.x + 20, y)
  await page.mouse.down()
  await page.mouse.move(box.x + 30, y, { steps: 3 })
  await page.mouse.move(col0.x - 20, y, { steps: 8 })
  await page.waitForTimeout(900)
  const sun = await page.locator('.tg-col').nth(6).boundingBox()
  await page.mouse.move(sun.x + 30, y, { steps: 6 })
  await page.mouse.up()
  assert.match(await page.locator('.toast').first().innerText(), /taşındı: 15 Kas Paz/)
  assert.deepEqual(errors, [])
})

test('ana sayfa kartları gizlenip sıralanabilir', async (browser) => {
  const { page, errors } = await open(browser)
  await openMore(page)
  const titles = () => page.locator('.home .hcard').evaluateAll((els) => els.map((e) => e.querySelector('h3, .next-label')?.textContent?.trim()))
  const n = (await titles()).length
  assert.ok((await titles()).some((x) => /Bu Hafta/.test(x)))
  await page.getByRole('button', { name: /Ana sayfayı düzenle/ }).click()
  await page.locator('.menu-order li', { hasText: 'Bu Hafta' }).locator('input[type=checkbox]').uncheck()
  await page.locator('.menu-order li', { hasText: 'Notlarım' }).locator('input[type=checkbox]').check()
  await page.getByRole('button', { name: 'Notlarım yukarı' }).click()
  await page.keyboard.press('Escape')
  const t = await titles()
  assert.equal(t.length, n)
  assert.ok(!t.some((x) => /Bu Hafta/.test(x)))
  assert.ok(t.some((x) => /Notlarım/.test(x)))
  // Kalıcı (Diğer kartlar açık kalır)
  await page.reload()
  await page.waitForSelector('.home-edit')
  assert.equal((await titles()).length, n)
  assert.deepEqual(errors, [])
})

test('gider kategorisi, kaydettikten sonra Geri al ve Ctrl+Z', async (browser) => {
  const { page, errors, nav } = await open(browser)
  await nav('Ödemeler')
  await page.locator('.bills .chip', { hasText: 'Doğalgaz' }).click()
  // Addan tahmin edilen kategori seçili gelir
  assert.equal(await page.locator('.modal .chip.sel', { hasText: 'Fatura' }).count(), 1)
  await page.locator('.modal .chip', { hasText: 'Abonelik' }).click()
  await page.locator('.modal-foot .btn.primary').click()
  assert.match(await page.locator('.bill-list').innerText(), /Doğalgaz[\s\S]*Abonelik/)
  // Bildirimdeki "Geri al" kaydı geri alır
  await page.locator('.toast button', { hasText: 'Geri al' }).click()
  assert.equal(await page.locator('.bill-list', { hasText: 'Doğalgaz' }).count(), 0)
  // Ctrl+Z: görev ekleyip geri al
  await nav('Görevler')
  await page.locator('.todo-add > input').fill('Geri alınacak görev')
  await page.keyboard.press('Enter')
  await page.locator('.todo-list', { hasText: 'Geri alınacak görev' }).waitFor()
  await page.locator('.page-head h2').click()
  await page.keyboard.press('Control+z')
  await page.locator('.toast', { hasText: 'geri alındı' }).waitFor()
  assert.equal(await page.locator('.todo-list', { hasText: 'Geri alınacak görev' }).count(), 0)
  assert.deepEqual(errors, [])
})

test('erişilebilirlik: simge düğmelerinin adı var, kartlar klavyeyle açılır', async (browser) => {
  const { page, errors, nav } = await open(browser)
  for (const p of ['Bugün', 'Takvim', 'Ödemeler', 'Raporlar']) {
    await nav(p)
    const unnamed = await page.locator('button').evaluateAll((els) =>
      els.filter((b) => b.offsetParent !== null && !(b.getAttribute('aria-label') || b.getAttribute('title') || b.textContent?.trim())).map((b) => b.outerHTML.slice(0, 80)))
    assert.deepEqual(unnamed, [], p)
  }
  assert.deepEqual(errors, [])
})

test('web kilidi: giriş yapılmadan uygulama açılmaz, yalnızca giriş ekranı görünür', async (browser) => {
  const { page, errors } = await open(browser)
  await page.evaluate(() => localStorage.setItem('da-kilit-dene', '1'))
  await page.reload()
  await page.waitForSelector('.account-gate')
  assert.equal(await page.locator('.side-nav, .bottom-nav, .home-grid').count(), 0)
  assert.equal(await page.getByRole('button', { name: 'Giriş yap', exact: true }).count() > 0, true)
  await page.evaluate(() => localStorage.removeItem('da-kilit-dene'))
  await page.reload()
  await page.waitForSelector('.side-nav')
  assert.deepEqual(errors, [])
})

test('temalar: varsayılan Sade; Gün batımı, Kış ve Gece seçilebilir; klasik tema yok', async (browser) => {
  const { page, errors, nav } = await open(browser)
  const scene = () => page.evaluate(() => document.documentElement.getAttribute('data-scene'))
  const design = () => page.evaluate(() => document.documentElement.getAttribute('data-design'))
  assert.equal(await design(), 'sade')
  assert.equal(await page.locator('.home-scene svg').count(), 0)
  assert.equal(await page.locator('.week-strip .wk-day').count(), 7)
  await nav('Ayarlar')
  await page.locator('.scene-card', { hasText: 'Gün batımı' }).click()
  assert.equal(await scene(), 'gunbatimi')
  assert.equal(await design(), null)
  await page.locator('.scene-card', { hasText: 'Kış' }).click()
  assert.equal(await scene(), 'kis')
  assert.equal(await page.locator('.scene-card', { hasText: 'Klasik' }).count(), 0)
  await page.locator('.scene-card', { hasText: 'Gece' }).click()
  assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark')
  assert.deepEqual(errors, [])
})

test('ana sayfa: Ders Defteri\'nden konu yazma, boş saatten ders ekleme, özet çipleri', async (browser) => {
  const { page, errors } = await open(browser)
  await seed(page)
  await page.waitForSelector('.home-edit')
  // 09:00 dersi bitti, konusu yok → Ders Defteri'nde
  const card = page.locator('.pending-card')
  assert.match(await card.innerText(), /Gül/)
  assert.match(await page.locator('.day-chips').innerText(), /1 kayıt bekliyor/)
  await card.locator('input').fill('Kesirler giriş')
  await card.locator('input').press('Enter')
  assert.match(await card.innerText(), /Son derslerin konusu yazıldı/)
  // Zaman çizelgesinde konu görünür
  assert.match(await page.locator('.lessons-card').innerText(), /Kesirler giriş/)
  // Sıradaki ders kartında geçen dersin konusu
  assert.match(await page.locator('.next-card').innerText(), /Geçen ders[\s\S]*Kesirler giriş/i)
  // Boş saatten ders ekleme: pencere o saatle açılır
  const chip = page.locator('.free-chip').first()
  const start = (await chip.locator('b').innerText()).split(' ')[0]
  await chip.click()
  assert.equal(await page.locator('.modal').count(), 1)
  const modalText = await page.locator('.modal').evaluate((m) => m.innerText + ' ' + [...m.querySelectorAll('input, select')].map((i) => i.value).join(' '))
  assert.match(modalText, new RegExp(start.replace(':', '.?')))
  assert.deepEqual(errors, [])
})

test('haftada iki gün tekrar; toplu deneme; ödemede bitiş ayı', async (browser) => {
  const { page, errors, nav } = await open(browser)
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('ders-asistan-v1'))
    d.students = [{ id: 's1', name: 'Gül', fee: 600, active: true, color: '#43a047', createdAt: 1 }]
    d.groups = { '8-H': { code: '8-H', color: '#1e88e5' } }
    d.savedAt = Date.now() + 1e6
    localStorage.setItem('ders-asistan-v1', JSON.stringify(d))
  })
  await page.reload()
  // 16.11.2026 Pzt + Per, 4 hafta → 8 ders; 29 Ekim gibi tatiller atlanmaz
  const newEv = async () => {
    await page.locator('.create-btn').click()
    await page.locator('button', { hasText: /^Ders \/ etkinlik$/ }).click()
    await page.locator('.modal', { hasText: 'Yeni etkinlik' }).waitFor()
  }
  await newEv()
  await page.locator('.modal select').first().selectOption({ label: 'Gül' })
  await page.locator('.repeat-box input[type=checkbox]').first().check()
  await page.locator('.repeat-box .chip', { hasText: 'Per' }).click()
  await page.locator('.rt-row', { hasText: 'Perşembe' }).waitFor()
  const count = await page.locator('.repeat-box').innerText()
  assert.match(count, /\d+ etkinlik/)
  await page.locator('.modal-foot .btn.primary').click()
  const evs = await page.evaluate(() => JSON.parse(localStorage.getItem('ders-asistan-v1')).events)
  const days = new Set(evs.map((e) => new Date(e.date + 'T12:00').getDay()))
  assert.deepEqual([...days].sort(), [1, 4])
  // Toplu deneme sınavı
  await newEv()
  await page.locator('.modal .seg button', { hasText: 'Kurum dersi' }).click()
  await page.locator('.modal .seg button', { hasText: 'Deneme sınavı' }).click()
  await page.locator('.modal select').first().selectOption('__tum')
  await page.locator('.modal-foot .btn.primary').click()
  const top = await page.evaluate(() => JSON.parse(localStorage.getItem('ders-asistan-v1')).events.find((e) => e.sub === 'deneme'))
  assert.equal(top.groupCode, undefined)
  assert.match(top.title, /Tüm sınıflar/)
  // Ödemede bitiş ayı
  await nav('Ödemeler')
  await page.locator('.bills .chip', { hasText: 'Kira' }).click()
  await page.locator('.modal input[type=month]').nth(1).fill('2027-06')
  await page.locator('.modal-foot .btn.primary').click()
  const bill = await page.evaluate(() => JSON.parse(localStorage.getItem('ders-asistan-v1')).bills.find((b) => b.name === 'Kira'))
  assert.equal(bill.until, '2027-06')
  assert.deepEqual(errors, [])
})

test('Ders Defteri sayfası: konu yazma, gerek yok, sınıf için sorma; öğrenci sınıfı ve süzgeç', async (browser) => {
  const { page, errors, nav } = await open(browser)
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('ders-asistan-v1'))
    d.groups = { '8-H': { code: '8-H', color: '#1e88e5' } }
    d.students = [{ id: 's1', name: 'Gül', fee: 600, active: true, color: '#43a047', grade: '8', createdAt: 1 }, { id: 's2', name: 'Emir', fee: 600, active: true, color: '#e53935', grade: 'KPSS', createdAt: 1 }]
    const mk = (id, date, kind, extra) => ({ id, date, start: '10:00', end: '11:00', kind, status: 'planned', title: id, ...extra })
    d.events = [mk('a', '2026-11-10', 'ozel', { studentId: 's1' }), mk('b', '2026-11-12', 'ozel', { studentId: 's2' }), mk('c', '2026-11-13', 'kurum', { groupCode: '8-H' }), mk('d', '2026-11-14', 'kurum', { groupCode: '8-H' })]
    d.savedAt = Date.now() + 1e6
    localStorage.setItem('ders-asistan-v1', JSON.stringify(d))
  })
  await page.reload()
  await nav('Ders Defteri')
  const list = page.locator('.book-list')
  await page.locator('.book-list li').first().waitFor()
  assert.equal(await page.locator('.book-list li').count(), 4)
  // Konu yaz
  await page.locator('.book-list li', { hasText: 'Gül' }).locator('input').fill('Kesirler')
  await page.locator('.book-list li', { hasText: 'Gül' }).locator('input').press('Enter')
  // Gerek yok
  await page.locator('.book-list li', { hasText: 'Emir' }).getByRole('button', { name: /Gerek yok/ }).click()
  // Sınıf için sorma: 8-H'nin iki dersi birden kalkar
  await page.locator('.book-list li', { hasText: '8-H' }).first().getByRole('button', { name: /sorma/ }).click()
  assert.equal(await list.count(), 0)
  assert.match(await page.locator('.book-muted').innerText(), /8-H/)
  // Yazılanlar
  await page.locator('.tabs-seg button', { hasText: 'Yazılanlar' }).click()
  assert.match(await page.locator('.book-list').innerText(), /Gül[\s\S]*Kesirler/)
  // Öğrenci sınıfı süzgeci
  await nav('Öğrenciler')
  await page.locator('.grade-filter .chip', { hasText: 'KPSS' }).click()
  const names = await page.locator('.cards .card b').allInnerTexts()
  assert.equal(names.length, 1)
  assert.match(names[0], /Emir/)
  assert.deepEqual(errors, [])
})

test('geri sayım kartı: ileri tarihli görev ve tek seferlik etkinlik; gece selamlaması', async (browser) => {
  const { page, errors } = await open(browser)
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('ders-asistan-v1'))
    d.tasks = [{ id: 't1', title: 'Sezgisel Optimizasyon Proje', due: '2026-12-17', done: false, createdAt: Date.now() - 864e5 * 10 }, { id: 't2', title: 'Yarınki iş', due: '2026-11-17', done: false, createdAt: 1 }]
    d.events = [{ id: 'e1', kind: 'diger', title: 'Konferans', date: '2026-11-20', start: '10:00', end: '12:00', status: 'planned', createdAt: 1 }]
    d.savedAt = Date.now() + 1e6
    localStorage.setItem('ders-asistan-v1', JSON.stringify(d))
  })
  await page.reload()
  await openMore(page)
  const card = page.locator('.countdown-card')
  await card.waitFor()
  // En yakın: Konferans (4 gün); proje listede (31 gün); 1 gün sonraki sıradan görev otomatik girmez
  assert.match(await card.locator('.cd-hero').innerText(), /4[\s\S]*Konferans/)
  assert.match(await card.innerText(), /Sezgisel Optimizasyon Proje[\s\S]*31 gün/)
  assert.ok(!/Yarınki iş/.test(await card.innerText()))
  assert.deepEqual(errors, [])
  // Gece 00:10'da "İyi geceler"
  const p2 = await browser.newPage({ viewport: { width: 1360, height: 900 } })
  await p2.clock.install({ time: new Date('2026-11-16T00:10:00') })
  await p2.goto(BASE)
  await p2.getByRole('button', { name: 'Başlayalım' }).click()
  assert.match(await p2.locator('.home-hello h1').innerText(), /İyi geceler/)
  await p2.close()
})

test('iptal nedeni seçilir ve Raporlar → Dersler\'de görünür', async (browser) => {
  const { page, errors, nav } = await open(browser)
  await seed(page)
  await page.waitForSelector('.home-edit')
  await page.locator('.dt-card').first().click()
  await page.locator('.peek-btn', { hasText: 'İptal et' }).click()
  await page.locator('.cancel-why .chip', { hasText: 'Hastalık' }).click()
  await page.keyboard.press('Escape')
  await nav('Raporlar')
  const text = await page.locator('.page').innerText()
  assert.match(text, /İptaller[\s\S]*Hastalık[\s\S]*Gül/)
  assert.deepEqual(errors, [])
})

await waitForServer()
const browser = await chromium.launch()
let failed = 0
for (const t of tests.filter((x) => !process.env.E2E_ONLY || x.name.includes(process.env.E2E_ONLY))) {
  const started = Date.now()
  try {
    await t.fn(browser)
    console.log(`✓ ${t.name} (${Date.now() - started} ms)`)
  } catch (e) {
    failed++
    console.error(`✗ ${t.name}\n  ${String(e.message ?? e).split('\n').slice(0, 6).join('\n  ')}`)
  }
}
await browser.close()
stop()
console.log(failed ? `\n${failed} test başarısız` : `\n${tests.length} testin hepsi geçti`)
process.exit(failed ? 1 : 0)
