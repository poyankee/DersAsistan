// @vitest-environment node
/**
 * Eşitleme sunucusunun güvenlik testleri: gerçek PHP sunucusunu başlatıp saldırı senaryolarını dener.
 * PHP (PDO SQLite ile) yoksa testler atlanır.
 * MySQL ile denemek için: DA_TEST_MYSQL="kullanici:parola@127.0.0.1:3306" (kullanıcının veritabanı oluşturma izni olmalı).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { spawn, execSync, type ChildProcess } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { changePassword, createAccount, isRecoveryKey, login, open, recoverAccount, renewRecoveryKey, seal } from '../src/lib/sync'

let hasPhp = false
try {
  execSync('php -r "exit(in_array(\'sqlite\', PDO::getAvailableDrivers()) ? 0 : 1);"', { stdio: 'ignore' })
  hasPhp = true
} catch {
  hasPhp = false
}

interface Srv {
  url: string
  dir: string
  proc: ChildProcess
  dbName?: string
}

let port = 4300 + Math.floor(Math.random() * 500)

/** MySQL ile çalışılıyorsa bağlantı bilgileri; yoksa SQLite */
const MY = (() => {
  const m = /^([^:]+):([^@]*)@([^:]+):(\d+)$/.exec(process.env.DA_TEST_MYSQL ?? '')
  return m ? { user: m[1], pass: m[2], host: m[3], port: Number(m[4]) } : null
})()
const mysqlCli = (sql: string, db = '') =>
  execSync(`mysql -h${MY!.host} -P${MY!.port} -u${MY!.user} -p'${MY!.pass}' ${db} -e ${JSON.stringify(sql)}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString()

/** Sunucunun tuttuğu tüm veri (SQLite dosyaları ya da MySQL dökümü): içinde gizli bilgi olmadığını denetlemek için */
function storedBlob(s: Srv): string {
  if (s.dbName) return execSync(`mysqldump -h${MY!.host} -P${MY!.port} -u${MY!.user} -p'${MY!.pass}' ${s.dbName}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString('latin1')
  const vdir = join(s.dir, 'veri')
  return readdirSync(vdir).filter((f) => f.startsWith('ders-')).map((f) => readFileSync(join(vdir, f)).toString('latin1')).join('')
}

async function startServer(): Promise<Srv> {
  const dir = mkdtempSync(join(tmpdir(), 'ders-guvenlik-'))
  cpSync(join(__dirname), dir, { recursive: true, filter: (src) => !src.endsWith('.test.ts') })
  const p = port++
  let dbName: string | undefined
  let dbConf = ''
  if (MY) {
    dbName = `da_test_${p}_${Math.random().toString(36).slice(2, 8)}`
    mysqlCli(`CREATE DATABASE ${dbName} CHARACTER SET utf8mb4`)
    dbConf = `$DB = ['host' => '${MY.host}', 'port' => ${MY.port}, 'name' => '${dbName}', 'user' => '${MY.user}', 'pass' => '${MY.pass}'];\n`
  }
  writeFileSync(join(dir, 'ayarlar.php'), `<?php\n$DATA_DIR = ${JSON.stringify(join(dir, 'veri'))};\n${dbConf}$ALLOWED_ORIGINS[] = 'https://izinli.example';\n`)
  const proc = spawn('php', ['-S', `127.0.0.1:${p}`, '-t', dir], { stdio: 'ignore' })
  const url = `http://127.0.0.1:${p}/api.php`
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(url)).ok) break
    } catch {
      /* bekle */
    }
    await new Promise((r) => setTimeout(r, 100))
  }
  return { url, dir, proc, dbName }
}

async function post(s: Srv, a: string, body: unknown, token?: string, extra: Record<string, string> = {}) {
  const r = await fetch(`${s.url}?a=${a}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...extra },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
  return { status: r.status, headers: r.headers, json: (await r.json().catch(() => ({}))) as Record<string, unknown> }
}

const code = (s: Srv) => /\n([A-Z2-9]{12})\n/.exec(readFileSync(join(s.dir, 'veri', 'KURULUM-KODU.txt'), 'utf8'))![1]
const AUTH = 'a'.repeat(64)
const RAUTH = 'd'.repeat(64)
const WRAP = 'V1JBUFdSQVBXUkFQ'
const account = { user: 'ogretmen', salt: 'c2FsdHNhbHRzYWx0c2FsdA==', kdf: 'pbkdf2-sha256-600000', auth: AUTH, wrap: WRAP, rauth: RAUTH, rwrap: 'UldSQVA=', device: 'Telefon' }

async function ready(s: Srv) {
  await fetch(s.url)
  const r = await post(s, 'kayit', { ...account, code: code(s) })
  expect(r.status).toBe(200)
  return r.json.token as string
}

describe.skipIf(!hasPhp)('eşitleme sunucusu güvenliği', () => {
  let s: Srv
  beforeAll(async () => {
    s = await startServer()
  })
  afterAll(() => s?.proc.kill())

  it('durum bilgisi sürüm sızdırmaz, güvenlik başlıkları gönderir, kurulum kodu dosyası oluşturur', async () => {
    const r = await fetch(s.url)
    const j = await r.json()
    expect(j).toMatchObject({ ok: true, app: 'ders-asistani', setup: false })
    expect(JSON.stringify(j)).not.toMatch(/php/i)
    expect(r.headers.get('x-content-type-options')).toBe('nosniff')
    expect(r.headers.get('x-frame-options')).toBe('DENY')
    expect(r.headers.get('cache-control')).toContain('no-store')
    expect(r.headers.get('x-powered-by')).toBeNull()
    expect(existsSync(join(s.dir, 'veri', 'KURULUM-KODU.txt'))).toBe(true)
    // Veri klasörü korumalı, veritabanı adı tahmin edilemez
    expect(readFileSync(join(s.dir, 'veri', '.htaccess'), 'utf8')).toContain('Require all denied')
    if (MY) {
      // MySQL: veriler veritabanında; veri klasöründe veritabanı dosyası yok
      expect(j.db).toBe('mysql')
      expect(readdirSync(join(s.dir, 'veri')).some((f) => f.endsWith('.sqlite'))).toBe(false)
    } else {
      expect(j.db).toBe('sqlite')
      expect(readdirSync(join(s.dir, 'veri')).some((f) => /^ders-[0-9a-f]{32}\.sqlite$/.test(f))).toBe(true)
    }
  })

  it('ilk hesap kurulum kodu olmadan açılamaz (sunucuyu ilk bulan ele geçiremez)', async () => {
    expect((await post(s, 'kayit', account)).status).toBe(403)
    expect((await post(s, 'kayit', { ...account, code: 'YANLISKOD234' })).status).toBe(403)
    expect((await post(s, 'kayit', { ...account, code: code(s), auth: 'kisa' })).status).toBe(400)
    expect((await post(s, 'kayit', { ...account, code: code(s), rauth: undefined })).status).toBe(400)
    const c = code(s)
    const r = await post(s, 'kayit', { ...account, code: c.toLowerCase().replace(/(.{4})/g, '$1-') })
    expect(r.status).toBe(200)
    expect(r.json.admin).toBe(true)
    // Kod dosyası silinir; aynı kodla ya da kodsuz ikinci hesap açılamaz (sunucu kişiye özel)
    expect(existsSync(join(s.dir, 'veri', 'KURULUM-KODU.txt'))).toBe(false)
    expect((await post(s, 'kayit', { ...account, user: 'saldirgan', code: c })).status).toBe(403)
    expect((await post(s, 'kayit', { ...account, user: 'saldirgan', code: '' })).status).toBe(403)
  })

  it('yalnızca POST; GET ile veri uçları çalışmaz', async () => {
    expect((await fetch(`${s.url}?a=al`)).status).toBe(405)
    expect((await fetch(`${s.url}?a=cihazlar`)).status).toBe(405)
  })

  it('kullanıcı adının varlığı anlaşılmaz', async () => {
    const real = await post(s, 'on-giris', { user: 'ogretmen' })
    const fake1 = await post(s, 'on-giris', { user: 'olmayan' })
    const fake2 = await post(s, 'on-giris', { user: 'olmayan' })
    expect(fake1.status).toBe(200)
    expect(Object.keys(fake1.json).sort()).toEqual(Object.keys(real.json).sort())
    expect(fake1.json.salt).toBe(fake2.json.salt)
    expect(fake1.json.salt).not.toBe(real.json.salt)
    expect((await post(s, 'giris', { user: 'olmayan', auth: AUTH })).json.error).toBe((await post(s, 'giris', { user: 'ogretmen', auth: 'b'.repeat(64) })).json.error)
  })

  it('oturumsuz ve sahte oturumla veri okunamaz / yazılamaz', async () => {
    expect((await post(s, 'al', { since: 0 })).status).toBe(401)
    expect((await post(s, 'al', { since: 0 }, 'x'.repeat(43))).status).toBe(401)
    expect((await post(s, 'gonder', { changes: [] }, 'bozuk token')).status).toBe(401)
    expect((await post(s, 'cihazlar', {}, "' OR 1=1 --")).status).toBe(401)
  })

  it('SQL enjeksiyonu işe yaramaz; kayıt kimlikleri olduğu gibi saklanır', async () => {
    expect([400, 403]).toContain((await post(s, 'giris', { user: "ogretmen' OR '1'='1", auth: AUTH })).status)
    const t = (await post(s, 'giris', { user: 'ogretmen', auth: AUTH, device: 'Telefon' })).json.token as string
    const id = "x'); DROP TABLE records; --"
    expect((await post(s, 'gonder', { changes: [{ c: 'events', i: id, d: 'QUJD', u: Date.now() }] }, t)).status).toBe(200)
    const r = await post(s, 'al', { since: 0 }, t)
    expect((r.json.changes as { i: string }[]).map((c) => c.i)).toContain(id)
    // Koleksiyon adı yalnızca harf olabilir
    expect((await post(s, 'gonder', { changes: [{ c: 'a;b', i: '1', d: 'QUJD', u: 1 }] }, t)).status).toBe(400)
  })

  it('şifresiz / bozuk veri ve aşırı büyük istekler reddedilir', async () => {
    const t = (await post(s, 'giris', { user: 'ogretmen', auth: AUTH })).json.token as string
    expect((await post(s, 'gonder', { changes: [{ c: 'students', i: '1', d: '{"name":"düz metin"}', u: 1 }] }, t)).status).toBe(400)
    expect((await post(s, 'gonder', { changes: new Array(5001).fill({ c: 'a', i: '1', d: null, u: 1 }) }, t)).status).toBe(400)
    expect((await post(s, 'gonder', '{"changes": [', t)).status).toBe(400)
    const big = 'A'.repeat(21 * 1024 * 1024)
    const r = await post(s, 'gonder', `{"changes":[{"c":"a","i":"1","d":"${big}","u":1}]}`, t).catch(() => ({ status: 413 }))
    expect([413, 400]).toContain(r.status)
  })

  it('ileri saatli cihaz kaydı kilitleyemez', async () => {
    const t = (await post(s, 'giris', { user: 'ogretmen', auth: AUTH })).json.token as string
    await post(s, 'gonder', { changes: [{ c: 'tasks', i: 'saat', d: 'QQ==', u: Date.now() + 10 * 365 * 86400000 }] }, t)
    await new Promise((r) => setTimeout(r, 30))
    const r = await post(s, 'gonder', { changes: [{ c: 'tasks', i: 'saat', d: 'Qg==', u: Date.now() + 3 * 60000 }] }, t)
    expect(r.json.applied).toBe(1)
  })

  it('kaybolan cihazın oturumu kaldırılabilir', async () => {
    const a = (await post(s, 'giris', { user: 'ogretmen', auth: AUTH, device: 'Telefon' })).json.token as string
    const b = (await post(s, 'giris', { user: 'ogretmen', auth: AUTH, device: 'Kayıp tablet' })).json.token as string
    const list = (await post(s, 'cihazlar', {}, a)).json.devices as { id: string; device: string; current: boolean }[]
    const lost = list.find((d) => d.device === 'Kayıp tablet' && !d.current)!
    expect(lost.id).toMatch(/^[0-9a-f]{16}$/)
    // Oturum anahtarı listede görünmez
    expect(JSON.stringify(list)).not.toContain(b)
    expect((await post(s, 'cihaz-kaldir', { id: lost.id }, a)).json.removed).toBe(1)
    expect((await post(s, 'al', { since: 0 }, b)).status).toBe(401)
    expect((await post(s, 'al', { since: 0 }, a)).status).toBe(200)
  })

  it('yalnızca izinli kaynaklara CORS izni verilir', async () => {
    const evil = await fetch(s.url, { headers: { Origin: 'https://kotu.example' } })
    expect(evil.headers.get('access-control-allow-origin')).toBeNull()
    const ok = await fetch(s.url, { headers: { Origin: 'https://izinli.example' } })
    expect(ok.headers.get('access-control-allow-origin')).toBe('https://izinli.example')
  })

  it('kaba kuvvet denemeleri engellenir (en son: IP kilitlenir)', async () => {
    let last = 0
    for (let i = 0; i < 11; i++) last = (await post(s, 'giris', { user: 'ogretmen', auth: 'c'.repeat(64) })).status
    expect(last).toBe(429)
    // Doğru parola bile 15 dk boyunca reddedilir
    expect((await post(s, 'giris', { user: 'ogretmen', auth: AUTH })).status).toBe(429)
  }, 30_000)
})

describe.skipIf(!hasPhp)('sunucu: ayrı kurulum', () => {
  it('kurulum kodu da kaba kuvvete karşı sınırlı', async () => {
    const s = await startServer()
    try {
      await fetch(s.url)
      let last = 0
      for (let i = 0; i < 11; i++) last = (await post(s, 'kayit', { ...account, code: 'ABCDEFGHJKLM' })).status
      expect(last).toBe(429)
      expect((await post(s, 'kayit', { ...account, code: code(s) })).status).toBe(429)
    } finally {
      s.proc.kill()
    }
  }, 30_000)

  it('oturum açılınca veri alınıp gönderilebilir', async () => {
    const s = await startServer()
    try {
      const t = await ready(s)
      expect((await post(s, 'gonder', { changes: [{ c: 'events', i: 'e1', d: 'QUJD', u: Date.now() }] }, t)).json.applied).toBe(1)
      expect((await post(s, 'al', { since: 0 }, t)).json.changes).toHaveLength(1)
    } finally {
      s.proc.kill()
    }
  })
})

describe.skipIf(!hasPhp)('sunucu: tek kullanıcı, kurtarma anahtarı, parola değiştirme', () => {
  let s: Srv
  let admin: string
  beforeAll(async () => {
    s = await startServer()
    admin = await ready(s)
  })
  afterAll(() => s?.proc.kill())

  it('yalnızca JSON kabul edilir (form ayrıştırıcısı devreye girmez)', async () => {
    const form = await fetch(`${s.url}?a=giris`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'user=ogretmen&auth=' + AUTH })
    expect(form.status).toBe(415)
    const multi = new FormData()
    multi.append('f', new Blob(['x']), 'a.txt')
    expect((await fetch(`${s.url}?a=giris`, { method: 'POST', body: multi })).status).toBe(415)
    expect((await fetch(s.url, { method: 'PUT' })).status).toBe(405)
  })

  it('tek kullanıcılık: ilk hesaptan sonra hesap açılamaz, davet ucu yok', async () => {
    expect((await post(s, 'kayit', { ...account, user: 'ogretmen', code: 'ABCD-EFGH-JKLM' })).status).toBe(403)
    expect((await post(s, 'kayit', { ...account, user: 'ogretmen' })).status).toBe(403)
    expect((await post(s, 'davet', {}, admin)).status).toBe(404)
    expect(existsSync(join(s.dir, 'veri', 'KURULUM-KODU.txt'))).toBe(false)
  })

  it('giriş şifreli veri anahtarını döner; parola değiştirmek mevcut parolayı ister ve diğer oturumları kapatır', async () => {
    const g = await post(s, 'giris', { user: 'ogretmen', auth: AUTH, device: 'Tablet' })
    expect(g.json.wrap).toBe(WRAP)
    const tablet = g.json.token as string
    const NEW = 'e'.repeat(64)
    expect((await post(s, 'parola', { current: 'f'.repeat(64), salt: account.salt, kdf: account.kdf, auth: NEW, wrap: 'WU5FVw==' }, admin)).status).toBe(403)
    const ok = await post(s, 'parola', { current: AUTH, salt: account.salt, kdf: account.kdf, auth: NEW, wrap: 'WU5FVw==' }, admin)
    expect(ok.status).toBe(200)
    expect(ok.json.closed).toBeGreaterThanOrEqual(1)
    expect((await post(s, 'al', { since: 0 }, tablet)).status).toBe(401)
    expect((await post(s, 'al', { since: 0 }, admin)).status).toBe(200)
    expect((await post(s, 'giris', { user: 'ogretmen', auth: AUTH })).status).toBe(403)
    const again = await post(s, 'giris', { user: 'ogretmen', auth: NEW })
    expect(again.json.wrap).toBe('WU5FVw==')
  })

  it('kurtarma anahtarı: yanlışsa veri anahtarı verilmez; doğruysa yeni parola belirlenir, tüm oturumlar kapanır', async () => {
    expect((await post(s, 'kurtar-on', { user: 'ogretmen', rauth: 'f'.repeat(64) })).status).toBe(403)
    expect((await post(s, 'kurtar-on', { user: 'olmayan', rauth: RAUTH })).status).toBe(403)
    const pre = await post(s, 'kurtar-on', { user: 'ogretmen', rauth: RAUTH })
    expect(pre.json.rwrap).toBe(account.rwrap)
    const old = (await post(s, 'giris', { user: 'ogretmen', auth: 'e'.repeat(64) })).json.token as string
    const NEW = '1'.repeat(64)
    expect((await post(s, 'kurtar', { user: 'ogretmen', rauth: 'f'.repeat(64), salt: account.salt, kdf: account.kdf, auth: NEW, wrap: WRAP })).status).toBe(403)
    const r = await post(s, 'kurtar', { user: 'ogretmen', rauth: RAUTH, salt: account.salt, kdf: account.kdf, auth: NEW, wrap: WRAP, device: 'Yeni telefon' })
    expect(r.status).toBe(200)
    expect((await post(s, 'al', { since: 0 }, old)).status).toBe(401)
    expect((await post(s, 'al', { since: 0 }, r.json.token as string)).status).toBe(200)
    // Kurtarma anahtarı yenilenince eskisi geçersiz olur (mevcut parola gerekir)
    const t = r.json.token as string
    expect((await post(s, 'kurtarma-yenile', { current: AUTH, rauth: '2'.repeat(64), rwrap: WRAP }, t)).status).toBe(403)
    expect((await post(s, 'kurtarma-yenile', { current: NEW, rauth: '2'.repeat(64), rwrap: WRAP }, t)).status).toBe(200)
    expect((await post(s, 'kurtar-on', { user: 'ogretmen', rauth: RAUTH })).status).toBe(403)
  }, 30_000)
})

describe('sunucu dosyaları', () => {
  it('.htaccess yalnızca api.php ve index.html\'e izin verir, PHP form ayrıştırıcısını kapatır', () => {
    const h = readFileSync(join(__dirname, '.htaccess'), 'utf8')
    expect(h).toMatch(/<FilesMatch "\.">[\s\S]*Require all denied/)
    expect(h).toContain('^(api\\.php|index\\.html|surum\\.json|surum\\.sig|web-[0-9]+\\.zip|DersAsistani\\.apk)$')
    expect(h).toContain('Options -Indexes')
    const ini = readFileSync(join(__dirname, '.user.ini'), 'utf8')
    for (const k of ['enable_post_data_reading = Off', 'file_uploads = Off', 'allow_url_fopen = Off', 'expose_php = Off', 'display_errors = Off']) expect(ini).toContain(k)
  })
})

describe.skipIf(!hasPhp)('uygulama ↔ sunucu: uçtan uca hesap akışı', () => {
  it('hesap aç → giriş → parola değiştir → kurtarma anahtarıyla yeni parola: veri anahtarı hep aynı, sunucu görmez', async () => {
    const s = await startServer()
    try {
      await fetch(s.url)
      const server = s.url
      const { cfg, recoveryKey } = await createAccount(server, 'Öğretmen', 'mavi kalem 3 sabah', 'Telefon', code(s))
      expect(isRecoveryKey(recoveryKey)).toBe(true)
      expect(cfg.admin).toBe(true)
      const secret = await seal('{"name":"Ayşe Yılmaz"}', cfg.encKey, 'students\u0001a')

      const tablet = await login(server, 'öğretmen', 'mavi kalem 3 sabah', 'Tablet')
      expect(tablet.encKey).toBe(cfg.encKey)
      await expect(login(server, 'öğretmen', 'yanlış parola 123', 'Tablet')).rejects.toThrow(/yanlış/)

      await changePassword(cfg, 'mavi kalem 3 sabah', 'yeşil defter 7 akşam')
      await expect(login(server, 'öğretmen', 'mavi kalem 3 sabah', 'X')).rejects.toThrow()
      expect((await login(server, 'öğretmen', 'yeşil defter 7 akşam', 'X')).encKey).toBe(cfg.encKey)

      // Parola unutuldu: kurtarma anahtarı (küçük harf ve tiresiz de olur) ile yeni parola
      const rec = await recoverAccount(server, 'öğretmen', recoveryKey.toLowerCase().replace(/-/g, ''), 'kırmızı silgi 9 öğle', 'Yeni telefon')
      expect(rec.encKey).toBe(cfg.encKey)
      expect(await open(secret, rec.encKey, 'students\u0001a')).toContain('Ayşe')
      await expect(recoverAccount(server, 'öğretmen', 'AAAA-AAAA-AAAA-AAAA-AAAA-AAAA', 'baska parola 12345', 'X')).rejects.toThrow()

      // Yeni kurtarma anahtarı: eskisi artık çalışmaz
      const rk2 = await renewRecoveryKey(rec, 'kırmızı silgi 9 öğle')
      expect(rk2).not.toBe(recoveryKey)
      await expect(recoverAccount(server, 'öğretmen', recoveryKey, 'baska parola 12345', 'X')).rejects.toThrow()

      // Sunucu dosyasında ne veri anahtarı ne parola ne kurtarma anahtarı düz hâlde bulunur
      const blob = storedBlob(s)
      expect(blob.length).toBeGreaterThan(100)
      for (const x of [cfg.encKey, recoveryKey.replace(/-/g, ''), rk2.replace(/-/g, ''), 'kalem', 'silgi']) expect(blob).not.toContain(x)
    } finally {
      s.proc.kill()
    }
  }, 60_000)
})

/** Testte doğrulama uygulamasının yerine geçer (RFC 6238, SHA-1, 6 hane) */
function totp(secretB32: string, offsetSteps = 0): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let bits = ''
  for (const ch of secretB32) bits += alphabet.indexOf(ch).toString(2).padStart(5, '0')
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)))
  const step = Math.floor(Date.now() / 30000) + offsetSteps
  const msg = Buffer.alloc(8)
  msg.writeBigUInt64BE(BigInt(step))
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const h = require('node:crypto').createHmac('sha1', key).update(msg).digest() as Buffer
  const o = h[19] & 0xf
  return String(((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000)).padStart(6, '0')
}

describe.skipIf(!hasPhp)('sunucu: iki adımlı doğrulama', () => {
  it('açılınca girişte kod istenir; yanlış/eski/tekrar kullanılan kod geçmez; kurtarma anahtarı kapatır', async () => {
    const s = await startServer()
    try {
      const t = await ready(s)
      expect((await post(s, 'cihazlar', {}, t)).json.iki_adim).toBe(false)
      // Başlatmak mevcut parolayı ister
      expect((await post(s, 'iki-adim-baslat', { current: 'f'.repeat(64) }, t)).status).toBe(403)
      const st = await post(s, 'iki-adim-baslat', { current: AUTH }, t)
      const secret = st.json.secret as string
      expect(secret).toMatch(/^[A-Z2-7]{32}$/)
      // Onaylanmadan etkin değil
      expect((await post(s, 'giris', { user: 'ogretmen', auth: AUTH })).status).toBe(200)
      expect((await post(s, 'iki-adim-onayla', { kod: '000000' }, t)).status).toBe(403)
      expect((await post(s, 'iki-adim-onayla', { kod: totp(secret) }, t)).status).toBe(200)
      expect((await post(s, 'cihazlar', {}, t)).json.iki_adim).toBe(true)

      // Kodsuz giriş: kod istenir (oturum verilmez, veri anahtarı verilmez)
      const noCode = await post(s, 'giris', { user: 'ogretmen', auth: AUTH })
      expect(noCode.status).toBe(403)
      expect(noCode.json.iki_adim).toBe(true)
      expect(noCode.json.token).toBeUndefined()
      expect(noCode.json.wrap).toBeUndefined()
      expect((await post(s, 'giris', { user: 'ogretmen', auth: AUTH, kod: '123456' })).status).toBe(403)
      // Kod doğru ama parola yanlışsa yine olmaz
      expect((await post(s, 'giris', { user: 'ogretmen', auth: 'b'.repeat(64), kod: totp(secret, 1) })).status).toBe(403)
      // 2 dk önceki kod geçmez
      expect((await post(s, 'giris', { user: 'ogretmen', auth: AUTH, kod: totp(secret, -4) })).status).toBe(403)
      const ok = await post(s, 'giris', { user: 'ogretmen', auth: AUTH, kod: totp(secret, 1) })
      expect(ok.status).toBe(200)
      expect(ok.json.wrap).toBe(WRAP)
      // Aynı kod ikinci kez kullanılamaz (araya giren biri tekrar edemez)
      expect((await post(s, 'giris', { user: 'ogretmen', auth: AUTH, kod: totp(secret, 1) })).status).toBe(403)

      // Kapatmak parola + kod ister
      expect((await post(s, 'iki-adim-kapat', { current: AUTH, kod: '000000' }, t)).status).toBe(403)

      // Kurtarma anahtarı (telefon kayboldu): doğrulamayı da kapatır
      const r = await post(s, 'kurtar', { user: 'ogretmen', rauth: RAUTH, salt: account.salt, kdf: account.kdf, auth: AUTH, wrap: WRAP })
      expect(r.status).toBe(200)
      expect(r.json.iki_adim_kapandi).toBe(true)
      expect((await post(s, 'giris', { user: 'ogretmen', auth: AUTH })).status).toBe(200)
    } finally {
      s.proc.kill()
    }
  }, 60_000)

  it.skipIf(!!MY)('eski sürümle kurulmuş (SQLite) veritabanı kendiliğinden güncellenir (veri kaybolmaz)', async () => {
    const s = await startServer()
    try {
      const t = await ready(s)
      await post(s, 'gonder', { changes: [{ c: 'events', i: 'eski', d: 'QUJD', u: Date.now() }] }, t)
      // Yeni sütunları silip eski şemayı taklit et
      const db = readdirSync(join(s.dir, 'veri')).find((f) => /^ders-.*\.sqlite$/.test(f))!
      execSync(`php -r '$p=new PDO("sqlite:${join(s.dir, 'veri', db)}"); foreach(["totp","totp_pending","totp_last"] as $c) $p->exec("ALTER TABLE users DROP COLUMN $c");'`)
      const g = await post(s, 'giris', { user: 'ogretmen', auth: AUTH })
      expect(g.status).toBe(200)
      expect(((await post(s, 'al', { since: 0 }, g.json.token as string)).json.changes as { i: string }[]).map((c) => c.i)).toContain('eski')
    } finally {
      s.proc.kill()
    }
  })

  it('api.X sunucusu yalnızca app.X web uygulamasına CORS izni verir', async () => {
    const s = await startServer()
    try {
      const curl = (host: string, origin: string) => execSync(`curl -s -D - -o /dev/null -H 'Host: ${host}' -H 'Origin: ${origin}' ${s.url}`).toString()
      expect(curl('api.ornek.com', 'https://app.ornek.com')).toMatch(/access-control-allow-origin: https:\/\/app\.ornek\.com/i)
      expect(curl('api.ornek.com', 'https://app.kotu.com')).not.toMatch(/access-control-allow-origin/i)
      expect(curl('api.ornek.com', 'http://app.ornek.com')).not.toMatch(/access-control-allow-origin/i)
    } finally {
      s.proc.kill()
    }
  })
})
