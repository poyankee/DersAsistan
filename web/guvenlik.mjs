// iPhone / web sürümünün güvenlik başlıkları. Hem sunucudaki .htaccess hem de testlerdeki önizleme sunucusu
// buradan üretilir; böylece testler gerçek kurallarla çalışır.

export const API_ORIGIN = 'https://api.poyrazdogan.com'

/**
 * İçerik güvenlik politikası:
 * - Betikler yalnızca uygulamanın kendi dosyalarından (satır içi betik, eval, dış kaynak yok)
 * - Bağlantı yalnızca uygulamanın kendisine ve hesap sunucusuna: bir açık bulunsa bile veri başka yere gönderilemez
 * - Çerçeve içine alınamaz, form gönderemez, eklenti çalıştıramaz
 */
export function csp(extraConnect = []) {
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    ['connect-src', "'self'", API_ORIGIN, ...extraConnect].join(' '),
    "worker-src 'self'",
    "manifest-src 'self'",
    "media-src 'self' blob:",
    "object-src 'none'",
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'none'",
    'upgrade-insecure-requests',
  ].join('; ')
}

export const PERMISSIONS = 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), bluetooth=(), serial=(), hid=(), interest-cohort=()'

export function headers(extraConnect = []) {
  return {
    'Content-Security-Policy': csp(extraConnect),
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': PERMISSIONS,
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin',
  }
}

/** Sunucuda uygulama klasörüne konan .htaccess */
export function htaccess() {
  const h = headers()
  const set = Object.entries(h).map(([k, v]) => `  Header always set ${k} "${v}"`).join('\n')
  return `# Ders Asistanı web uygulaması (iPhone) — otomatik üretilir, elle değiştirmeyin (web/guvenlik.mjs)
Options -Indexes -MultiViews
DirectoryIndex index.html
ServerSignature Off

<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteCond %{REQUEST_METHOD} !^(GET|HEAD)$
  RewriteRule ^ - [R=405,L]
  RewriteCond %{HTTPS} off
  RewriteCond %{HTTP:X-Forwarded-Proto} !https
  RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]
</IfModule>

# Nokta ile başlayan dosyalar, bütünlük listesi dışındaki betik/ayar dosyaları web'e kapalı
<FilesMatch "(^\\.|\\.(php|phtml|phar|cgi|pl|py|sh|ini|log|bak|sql|sqlite)$)">
  <IfModule mod_authz_core.c>
    Require all denied
  </IfModule>
  <IfModule !mod_authz_core.c>
    Order allow,deny
    Deny from all
  </IfModule>
</FilesMatch>
# Bu klasörde PHP hiç çalışmasın (sunucuya bir dosya sızdırılsa bile çalıştırılamaz)
<IfModule mod_php.c>
  php_flag engine off
</IfModule>
RemoveHandler .php .phtml .phar
RemoveType .php .phtml .phar

AddType application/manifest+json .webmanifest
<IfModule mod_headers.c>
${set}
  Header always set Strict-Transport-Security "max-age=31536000"
  Header always unset X-Powered-By
  <FilesMatch "^(index\\.html|sw\\.js|splash\\.js|manifest\\.webmanifest|butunluk\\.json)$">
    Header set Cache-Control "no-cache"
  </FilesMatch>
  <FilesMatch "\\.(js|css|woff2|png|svg)$">
    Header set Cache-Control "public, max-age=31536000, immutable"
  </FilesMatch>
</IfModule>
`
}
