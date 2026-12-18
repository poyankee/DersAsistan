// Canlı sitedeki dosyaların GitHub'da yayımlanmış hâlleriyle aynı olduğunu denetler.
// Biri hostinge sızıp uygulamayı değiştirirse (ör. parolayı çalan bir kod eklerse) bu denetim
// başarısız olur ve GitHub hesap sahibine e-posta gönderir.
//
// Kullanım: node scripts/check-live.mjs <web uygulaması adresi> <beklenenler klasörü>
//   beklenenler klasörü: butunluk-*.json (Releases'te yayımlanmış web sürümlerinin listeleri)
// Not: api.php burada denetlenmez; veriler uçtan uca şifreli olduğundan sunucu kodu değişse bile
// verileri okuyamaz. Asıl risk tarayıcıya giden uygulama kodudur; o da burada denetlenir.
import { readdirSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'

const [appUrl, dir] = process.argv.slice(2)
const sha = (buf) => createHash('sha256').update(buf).digest('hex')
const problems = []

async function get(url) {
  try {
    const r = await fetch(url, { redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(30000) })
    return { status: r.status, body: Buffer.from(await r.arrayBuffer()) }
  } catch (e) {
    return { status: 0, body: Buffer.alloc(0), error: String(e?.cause?.code || e) }
  }
}

// --- Web uygulaması ---
const released = readdirSync(dir).filter((f) => /^butunluk-.*\.json$/.test(f)).map((f) => readFileSync(join(dir, f)))
if (appUrl) {
  const base = appUrl.replace(/\/?$/, '/')
  const index = await get(base + 'index.html')
  if (index.status === 0 || index.status === 404) {
    console.log(`Web uygulaması henüz kurulmamış (${base}: ${index.error || index.status}); atlandı.`)
  } else {
    const live = await get(base + 'butunluk.json')
    const match = live.status === 200 && released.some((b) => sha(b) === sha(live.body))
    if (!match) {
      problems.push(`butunluk.json yayımlanmış hiçbir sürüme uymuyor (HTTP ${live.status})`)
    } else {
      const { files } = JSON.parse(live.body.toString())
      for (const [path, want] of Object.entries(files)) {
        const r = await get(base + path)
        if (r.status !== 200) problems.push(`${path}: HTTP ${r.status}`)
        else if (sha(r.body) !== want) problems.push(`${path}: içerik DEĞİŞTİRİLMİŞ`)
      }
      console.log(`Web uygulaması: ${Object.keys(files).length} dosya denetlendi.`)
    }
    // Güvenlik başlıkları da yerinde olmalı (.htaccess silinirse koruma kalkar)
    const h = await fetch(base, { cache: 'no-store' }).catch(() => null)
    const csp = h?.headers.get('content-security-policy') || ''
    if (!/script-src 'self'/.test(csp)) problems.push('Content-Security-Policy başlığı eksik veya değiştirilmiş')
    if (!/max-age=\d{7,}/.test(h?.headers.get('strict-transport-security') || '')) problems.push('HSTS başlığı eksik')
  }
}

if (problems.length) {
  console.error('\n⚠️  BÜTÜNLÜK DENETİMİ BAŞARISIZ:\n - ' + problems.join('\n - '))
  console.error('\nHosting hesabınızın parolasını değiştirin ve dosyaları Releases sayfasındaki paketlerle yeniden yükleyin.')
  process.exit(1)
}
console.log('Her şey yolunda.')
