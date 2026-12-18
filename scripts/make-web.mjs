// iPhone / web sürümü paketi: dist/ + güvenlik .htaccess + bütünlük listesi (her dosyanın SHA-256'sı)
// Kullanım: node scripts/make-web.mjs <çıktı klasörü>
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, relative } from 'node:path'
import { htaccess } from '../web/guvenlik.mjs'

const out = process.argv[2] || 'web-dist'
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
cpSync('dist', out, { recursive: true })
writeFileSync(join(out, '.htaccess'), htaccess())

const files = []
const walk = (d) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f)
    if (statSync(p).isDirectory()) walk(p)
    else files.push(p)
  }
}
walk(out)
const list = {}
for (const p of files.sort()) {
  const rel = relative(out, p).split('\\').join('/')
  if (rel === 'butunluk.json' || rel.startsWith('.')) continue
  list[rel] = createHash('sha256').update(readFileSync(p)).digest('hex')
}
writeFileSync(join(out, 'butunluk.json'), JSON.stringify({ files: list }, null, 1) + '\n')
console.log(`Web paketi hazır: ${out} (${Object.keys(list).length} dosya)`)
