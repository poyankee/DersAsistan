/// <reference types="vitest" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { headers } from './web/guvenlik.mjs'

// Çevrimdışı önbelleğin adı her derlemede değişir: eski dosyalar temizlenir
const swVersion = {
  name: 'sw-version',
  closeBundle() {
    const f = 'dist/sw.js'
    if (!existsSync(f)) return
    const idx = existsSync('dist/index.html') ? readFileSync('dist/index.html') : ''
    const v = createHash('sha256').update(idx).digest('hex').slice(0, 12)
    writeFileSync(f, readFileSync(f, 'utf8').replace("'ders-asistani-v1'", `'ders-asistani-${v}'`))
  },
}

export default defineConfig({
  plugins: [react(), swVersion],
  // Önizleme (testler) sunucudaki güvenlik başlıklarıyla çalışır; testteki yerel eşitleme sunucusuna izin verilir
  preview: { headers: headers(['http://127.0.0.1:*', 'http://localhost:*']) },
  base: './',
  // Uygulama içi güncelleme: her derlemenin numarası (GitHub Actions çalıştırma numarası)
  define: { __BUILD__: JSON.stringify(Number(process.env.GITHUB_RUN_NUMBER ?? 0)) },
  test: { environment: 'jsdom', globals: true },
})
