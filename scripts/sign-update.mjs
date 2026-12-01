// Sürüm dosyasını (surum.json) gizli anahtarla imzalar → surum.sig (base64, ECDSA P-256 / SHA-256, r||s)
// Kullanım: node scripts/sign-update.mjs update/surum.json <anahtar.pem>
import { readFileSync, writeFileSync } from 'node:fs'
import { createPrivateKey, createPublicKey, sign, verify } from 'node:crypto'

const [file, keyFile] = process.argv.slice(2)
if (!file || !keyFile) {
  console.error('Kullanım: node scripts/sign-update.mjs <surum.json> <anahtar.pem>')
  process.exit(1)
}
const data = readFileSync(file)
const key = createPrivateKey(readFileSync(keyFile))
const sig = sign('sha256', data, { key, dsaEncoding: 'ieee-p1363' })
// Kendi kendini doğrula: uygulamanın yapacağı denetimin aynısı
if (!verify('sha256', data, { key: createPublicKey(key), dsaEncoding: 'ieee-p1363' }, sig)) {
  console.error('İmza doğrulanamadı')
  process.exit(1)
}
writeFileSync(file.replace(/\.json$/, '.sig'), sig.toString('base64') + '\n')
console.log('İmzalandı:', file)
