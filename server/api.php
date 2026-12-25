<?php
/**
 * Ders Asistanı — hesap ve eşitleme sunucusu
 *
 * Paylaşımlı hostingde çalışır (PHP 8.3+ önerilir, PDO SQLite gerekir; çoğu hostingde hazır gelir).
 * Kurulum: docs/ESITLEME-KURULUM.md · Güvenlik: docs/GUVENLIK.md
 *
 * Uçtan uca şifreleme: verileri açan anahtar (veri anahtarı) cihazda rastgele üretilir ve sunucuya yalnızca
 * parolanızla ve kurtarma anahtarınızla kilitlenmiş (şifreli) hâlde gelir. Parola ve kurtarma anahtarı sunucuya
 * hiç gitmez; giriş için onlardan ayrıca türetilen doğrulama değerleri gönderilir ve burada bcrypt ile saklanır.
 * Sunucuyu ya da hosting hesabını ele geçiren biri kayıtların içeriğini okuyamaz.
 *
 * Tek kullanıcılık: sunucuda yalnızca bir hesap açılabilir. O hesap veri klasöründeki KURULUM-KODU.txt dosyasındaki
 * kodla (yalnızca hosting paneline erişebilen kişi görür) açılır; hesap açıldıktan sonra yeni hesap açmak tamamen kapanır.
 */

declare(strict_types=1);

const API_VERSION = 3;
const MAX_BODY = 20 * 1024 * 1024;        // tek istekte en fazla 20 MB
const MAX_RECORD = 2 * 1024 * 1024;       // tek kayıt en fazla 2 MB (şifreli)
const MAX_USER_BYTES = 500 * 1024 * 1024; // hesap başına en fazla 500 MB
const MAX_CHANGES = 5000;                 // tek istekte en fazla değişiklik
const PULL_LIMIT = 2000;                  // tek seferde gönderilen kayıt sayısı
const FAIL_WINDOW = 900;                  // 15 dk
const FAIL_MAX_IP = 10;                   // 15 dk'da bir IP'den en fazla hatalı deneme
const FAIL_MAX_USER = 20;                 // 15 dk'da bir hesaba en fazla hatalı deneme (IP değiştirerek denemeye karşı)
const FAIL_MAX_ALL = 100;                 // 15 dk'da toplam en fazla hatalı deneme
const TOKEN_IDLE_DAYS = 180;              // 180 gün kullanılmayan oturum kapanır
const CLOCK_SKEW_MS = 120000;             // cihaz saati en fazla 2 dk ileride kabul edilir
const MIN_PHP = 80300;                    // bundan eski PHP'de uygulama "sunucu güncel değil" uyarısı gösterir
const B64 = '/^[A-Za-z0-9+\/]+={0,2}$/';
const HEX64 = '/^[0-9a-f]{64}$/';
const KDF_RE = '/^pbkdf2-sha256-\d{6,7}$/';

umask(0077);
@ini_set('display_errors', '0');
@ini_set('expose_php', '0');

// Veri klasörü: ayarlar.php'de $DATA_DIR verilmezse, mümkünse hosting ev klasöründe (web kökünün DIŞINDA) bir klasör seçilir ve
// seçim kalıcı olarak kaydedilir (veri-yolu.php). Olmazsa bu klasördeki "veri" kullanılır (web'den kapalı).
$DATA_DIR = null;
// MySQL / MariaDB (önerilen): hosting panelinde oluşturulan veritabanı. Bilgiler ayarlar.php'ye yazılır, burada boş kalır.
// Boşsa veriler veri klasöründeki SQLite dosyasında tutulur.
$DB = ['host' => '', 'name' => '', 'user' => '', 'pass' => '', 'port' => 3306];
// Uygulama (Android) ve web / iPhone sürümü için izinli kaynaklar.
// Sunucu api.alanadi.com'daysa web uygulaması https://app.alanadi.com kendiliğinden izinlidir.
$ALLOWED_ORIGINS = ['https://localhost', 'capacitor://localhost'];
$__host = strtolower((string)($_SERVER['HTTP_HOST'] ?? ''));
if (preg_match('/^api\.([a-z0-9-]+(\.[a-z0-9-]+)+)$/', $__host, $__m)) $ALLOWED_ORIGINS[] = 'https://app.' . $__m[1];
unset($__host, $__m);
if (is_file(__DIR__ . '/ayarlar.php')) {
    require __DIR__ . '/ayarlar.php';
}

// ---------------------------------------------------------------------------

function security_headers(): void
{
    header_remove('X-Powered-By');
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header('Referrer-Policy: no-referrer');
    header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'");
    header('Cross-Origin-Resource-Policy: same-origin');
    header('X-Robots-Tag: noindex, nofollow');
    header('Cache-Control: no-store');
    if (is_https()) header('Strict-Transport-Security: max-age=31536000');
}

function is_https(): bool
{
    return (isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https')
        || (($_SERVER['SERVER_PORT'] ?? '') === '443');
}

function respond(int $code, array $body): void
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function fail(int $code, string $message): void
{
    respond($code, ['ok' => false, 'error' => $message]);
}

function cors(array $allowed): void
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $self = (is_https() ? 'https://' : 'http://') . ($_SERVER['HTTP_HOST'] ?? '');
    if ($origin !== '' && ($origin === $self || in_array($origin, $allowed, true))) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Vary: Origin');
        header('Access-Control-Allow-Headers: Content-Type, Authorization, X-DA-Token');
        header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
        header('Access-Control-Max-Age: 86400');
    }
    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
}

function protect_dir(string $dir): void
{
    if (!is_file("$dir/.htaccess")) {
        // Apache 2.4 ve 2.2 ile uyumlu: klasör web'den okunamaz
        @file_put_contents("$dir/.htaccess", "<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n  Order allow,deny\n  Deny from all\n</IfModule>\n");
    }
    if (!is_file("$dir/index.html")) @file_put_contents("$dir/index.html", '');
}

/** Veri klasörünü belirler: ayar > daha önce seçilen > web kökü dışı > yerel "veri" */
function data_dir(?string $configured): string
{
    if ($configured) return rtrim($configured, '/');
    $pointer = __DIR__ . '/veri-yolu.php';
    if (is_file($pointer)) {
        $p = include $pointer;
        if (is_string($p) && $p !== '') return $p;
    }
    $choice = __DIR__ . '/veri';
    // Hosting hesabının ev klasörü (cPanel/DirectAdmin/gcPanel'de web'e hiç açılmaz)
    $home = (string)(getenv('HOME') ?: '');
    if ($home === '' && function_exists('posix_getpwuid') && function_exists('posix_geteuid')) {
        $home = (string)(posix_getpwuid(posix_geteuid())['dir'] ?? '');
    }
    $root = realpath((string)($_SERVER['DOCUMENT_ROOT'] ?? '')) ?: __DIR__;
    if ($home !== '' && $home !== '/' && @is_dir($home)) {
        $outside = rtrim($home, '/') . '/ders-asistani-veri';
        // Web kökünün içinde olmamalı ve yazılabilir olmalı
        if (strpos($outside . '/', rtrim($root, '/') . '/') !== 0 && strpos($outside . '/', __DIR__ . '/') !== 0
            && (@is_dir($outside) || @mkdir($outside, 0700, true)) && @is_writable($outside)) {
            $choice = $outside;
        }
    }
    @file_put_contents($pointer, "<?php\n// Otomatik oluşturuldu: verilerin bulunduğu klasör. Silmeyin, değiştirmeyin.\nreturn " . var_export($choice, true) . ";\n");
    return $choice;
}

/** Veritabanı türü: 'mysql' ya da 'sqlite' */
function db_kind(PDO $pdo): string
{
    return $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql' ? 'mysql' : 'sqlite';
}

function db(string $dir, array $cfg): PDO
{
    if (!is_dir($dir) && !@mkdir($dir, 0700, true)) {
        fail(500, 'Veri klasörü oluşturulamadı: klasöre yazma izni verin (755).');
    }
    protect_dir($dir);
    $pdo = ($cfg['name'] ?? '') !== '' ? db_mysql($cfg) : db_sqlite($dir);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $pdo->setAttribute(PDO::ATTR_EMULATE_PREPARES, false);
    db_kind($pdo) === 'mysql' ? schema_mysql($pdo) : schema_sqlite($pdo);
    return $pdo;
}

function db_mysql(array $c): PDO
{
    if (!in_array('mysql', PDO::getAvailableDrivers(), true)) {
        fail(500, 'Hostingde PDO MySQL eklentisi yok. Panelden PHP eklentilerinde pdo_mysql\'ı açın.');
    }
    $dsn = 'mysql:host=' . ($c['host'] ?: 'localhost') . ';port=' . (int)($c['port'] ?? 3306) . ';dbname=' . $c['name'] . ';charset=utf8mb4';
    try {
        $pdo = new PDO($dsn, (string)($c['user'] ?? ''), (string)($c['pass'] ?? ''), [PDO::ATTR_TIMEOUT => 5]);
    } catch (Throwable $e) {
        // Bağlantı bilgileri yanıtta ya da kayıtta görünmesin
        error_log('Ders Asistanı: MySQL bağlantısı kurulamadı (' . get_class($e) . ')');
        fail(500, 'Veritabanına bağlanılamadı. ayarlar.php\'deki veritabanı adını, kullanıcıyı ve parolayı kontrol edin.');
    }
    $pdo->exec("SET SESSION sql_mode = 'STRICT_ALL_TABLES,NO_ENGINE_SUBSTITUTION', time_zone = '+00:00'");
    return $pdo;
}

function db_sqlite(string $dir): PDO
{
    if (!in_array('sqlite', PDO::getAvailableDrivers(), true)) {
        fail(500, 'Hostingde PDO SQLite eklentisi yok. Panelden PHP eklentilerinde pdo_sqlite\'ı açın.');
    }
    // Dosya adı tahmin edilemez: .htaccess'i dikkate almayan sunucularda da indirilemesin
    $found = glob($dir . '/ders-*.sqlite') ?: [];
    $file = $found[0] ?? ($dir . '/ders-' . bin2hex(random_bytes(16)) . '.sqlite');
    $pdo = new PDO('sqlite:' . $file);
    @chmod($file, 0600);
    return $pdo;
}

function schema_mysql(PDO $pdo): void
{
    // Bu uygulama için ayrı bir veritabanı açılması önerilir (tablo adları: users, tokens, records, attempts, secrets)
    $t = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin';
    $pdo->exec("CREATE TABLE IF NOT EXISTS users (
        id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL UNIQUE,
        salt VARCHAR(64) NOT NULL,
        kdf VARCHAR(40) NOT NULL,
        auth VARCHAR(255) NOT NULL,
        wrap VARCHAR(200) NOT NULL,
        rauth VARCHAR(255) NOT NULL,
        rwrap VARCHAR(200) NOT NULL,
        admin TINYINT NOT NULL DEFAULT 0,
        rev BIGINT NOT NULL DEFAULT 0,
        created BIGINT NOT NULL,
        totp VARCHAR(64) NULL,
        totp_pending VARCHAR(64) NULL,
        totp_last BIGINT NOT NULL DEFAULT 0
    ) $t");
    $pdo->exec("CREATE TABLE IF NOT EXISTS tokens (
        hash CHAR(64) NOT NULL PRIMARY KEY,
        user_id INT UNSIGNED NOT NULL,
        device VARCHAR(100) NOT NULL,
        created BIGINT NOT NULL,
        last_seen BIGINT NOT NULL,
        KEY tokens_user (user_id)
    ) $t");
    $pdo->exec("CREATE TABLE IF NOT EXISTS records (
        user_id INT UNSIGNED NOT NULL,
        coll VARCHAR(20) NOT NULL,
        id VARCHAR(300) NOT NULL,
        data MEDIUMTEXT NULL,
        updated BIGINT NOT NULL,
        rev BIGINT NOT NULL,
        device VARCHAR(16) NOT NULL DEFAULT '',
        PRIMARY KEY (user_id, coll, id),
        KEY records_rev (user_id, rev)
    ) $t");
    $pdo->exec("CREATE TABLE IF NOT EXISTS attempts (ip VARCHAR(64) NOT NULL, name VARCHAR(100) NOT NULL DEFAULT '', at BIGINT NOT NULL, KEY attempts_at (at), KEY attempts_ip (ip)) $t");
    $pdo->exec("CREATE TABLE IF NOT EXISTS secrets (name VARCHAR(40) NOT NULL PRIMARY KEY, value VARCHAR(255) NOT NULL) $t");
}

function schema_sqlite(PDO $pdo): void
{
    $pdo->exec('PRAGMA journal_mode = WAL');
    $pdo->exec('PRAGMA busy_timeout = 5000');
    $pdo->exec('PRAGMA secure_delete = ON');   // silinen veri dosyada üzerine yazılır
    $pdo->exec('PRAGMA trusted_schema = OFF');
    $pdo->exec('CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        salt TEXT NOT NULL,
        kdf TEXT NOT NULL,
        auth TEXT NOT NULL,
        wrap TEXT NOT NULL,
        rauth TEXT NOT NULL,
        rwrap TEXT NOT NULL,
        admin INTEGER NOT NULL DEFAULT 0,
        rev INTEGER NOT NULL DEFAULT 0,
        created INTEGER NOT NULL
    )');
    $pdo->exec('CREATE TABLE IF NOT EXISTS tokens (
        hash TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        device TEXT NOT NULL,
        created INTEGER NOT NULL,
        last_seen INTEGER NOT NULL
    )');
    $pdo->exec('CREATE TABLE IF NOT EXISTS records (
        user_id INTEGER NOT NULL,
        coll TEXT NOT NULL,
        id TEXT NOT NULL,
        data TEXT,
        updated INTEGER NOT NULL,
        rev INTEGER NOT NULL,
        device TEXT NOT NULL DEFAULT \'\',
        PRIMARY KEY (user_id, coll, id)
    )');
    $pdo->exec('CREATE INDEX IF NOT EXISTS records_rev ON records (user_id, rev)');
    $pdo->exec('DROP TABLE IF EXISTS invites'); // eski sürümlerin davet kodları (artık kullanılmıyor)
    $pdo->exec('CREATE TABLE IF NOT EXISTS attempts (ip TEXT NOT NULL, name TEXT NOT NULL DEFAULT \'\', at INTEGER NOT NULL)');
    $pdo->exec('CREATE TABLE IF NOT EXISTS secrets (name TEXT PRIMARY KEY, value TEXT NOT NULL)');
    // Sonradan eklenen sütunlar (eski kurulumlar kendiliğinden güncellenir)
    $cols = array_column($pdo->query('PRAGMA table_info(users)')->fetchAll(), 'name');
    foreach (['totp' => 'TEXT', 'totp_pending' => 'TEXT', 'totp_last' => 'INTEGER NOT NULL DEFAULT 0'] as $c => $type) {
        if (!in_array($c, $cols, true)) $pdo->exec("ALTER TABLE users ADD COLUMN $c $type");
    }
}

/** Sunucuya özel gizli değer (sahte tuz üretmek için) */
function server_secret(PDO $pdo): string
{
    $v = $pdo->query("SELECT value FROM secrets WHERE name = 'main'")->fetchColumn();
    if ($v === false) {
        $pdo->prepare((db_kind($pdo) === 'mysql' ? 'INSERT IGNORE' : 'INSERT OR IGNORE') . " INTO secrets (name, value) VALUES ('main', ?)")->execute([bin2hex(random_bytes(32))]);
        $v = $pdo->query("SELECT value FROM secrets WHERE name = 'main'")->fetchColumn();
    }
    return (string)$v;
}

function has_account(PDO $pdo): bool
{
    return (int)$pdo->query('SELECT COUNT(*) FROM users')->fetchColumn() > 0;
}

function random_code(int $len): string
{
    $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    $code = '';
    for ($i = 0; $i < $len; $i++) $code .= $alphabet[random_int(0, 31)];
    return $code;
}

function norm_code($v): string
{
    return is_string($v) ? strtoupper((string)preg_replace('/[\s-]+/', '', $v)) : '';
}

/** Hesap yokken kurulum kodu dosyası oluşturur; kodu yalnızca hosting paneline erişebilen kişi görebilir */
function setup_code(string $dir): string
{
    $f = "$dir/KURULUM-KODU.txt";
    if (!is_file($f)) {
        $code = random_code(12);
        @file_put_contents($f, "Ders Asistanı kurulum kodu (uygulamada ilk hesabı oluştururken \"Davet / kurulum kodu\" alanına girin):\n\n$code\n\nHesap oluşturulunca bu dosya kendiliğinden silinir.\n");
        @chmod($f, 0600);
    }
    $txt = (string)@file_get_contents($f);
    return preg_match('/\n([A-Z2-9]{12})\n/', $txt, $m) ? $m[1] : '';
}

function body(): array
{
    // Yalnızca JSON kabul edilir: PHP'nin form/dosya ayrıştırıcısı hiç devreye girmez
    $type = strtolower((string)($_SERVER['CONTENT_TYPE'] ?? ''));
    if (strpos($type, 'application/json') !== 0) fail(415, 'Geçersiz istek türü');
    $len = (int)($_SERVER['CONTENT_LENGTH'] ?? 0);
    if ($len > MAX_BODY) fail(413, 'İstek çok büyük');
    $raw = file_get_contents('php://input', false, null, 0, MAX_BODY + 1);
    if ($raw === false || strlen($raw) > MAX_BODY) fail(413, 'İstek çok büyük');
    if ($raw === '') return [];
    $j = json_decode($raw, true, 16);
    if (!is_array($j)) fail(400, 'Geçersiz istek');
    return $j;
}

function str($v, int $max, string $name, string $pattern = ''): string
{
    if (!is_string($v) || $v === '' || strlen($v) > $max) fail(400, "Geçersiz alan: $name");
    if ($pattern !== '' && !preg_match($pattern, $v)) fail(400, "Geçersiz alan: $name");
    return $v;
}

function username($v): string
{
    $name = mb_strtolower(trim(str($v, 100, 'user')), 'UTF-8');
    if ($name === '' || mb_strlen($name, 'UTF-8') > 40 || preg_match('/[\x00-\x1f\x7f<>"\'\\\\]/u', $name) || !mb_check_encoding($name, 'UTF-8')) {
        fail(400, 'Geçersiz kullanıcı adı');
    }
    return $name;
}

/** Hesap anahtarı alanları: tuz, KDF, doğrulama ve şifreli veri anahtarı */
function key_fields(array $b, string $prefix = ''): array
{
    return [
        'salt' => str($b[$prefix . 'salt'] ?? null, 64, 'salt', B64),
        'kdf' => str($b[$prefix . 'kdf'] ?? null, 40, 'kdf', KDF_RE),
        'auth' => str($b[$prefix . 'auth'] ?? null, 64, 'auth', HEX64),
        'wrap' => str($b[$prefix . 'wrap'] ?? null, 200, 'wrap', B64),
    ];
}

function device_name($v): string
{
    $d = is_string($v) ? trim((string)preg_replace('/[\x00-\x1f\x7f<>]/u', '', $v)) : '';
    return mb_substr($d, 0, 40, 'UTF-8') ?: 'Cihaz';
}

function client_ip(): string
{
    return (string)($_SERVER['REMOTE_ADDR'] ?? '?');
}

function blocked(PDO $pdo, string $name = ''): bool
{
    $pdo->prepare('DELETE FROM attempts WHERE at < ?')->execute([time() - FAIL_WINDOW]);
    $q = $pdo->prepare('SELECT COUNT(*) FROM attempts WHERE ip = ?');
    $q->execute([client_ip()]);
    if ((int)$q->fetchColumn() >= FAIL_MAX_IP) return true;
    if ($name !== '') {
        $q = $pdo->prepare('SELECT COUNT(*) FROM attempts WHERE name = ?');
        $q->execute([$name]);
        if ((int)$q->fetchColumn() >= FAIL_MAX_USER) return true;
    }
    return (int)$pdo->query('SELECT COUNT(*) FROM attempts')->fetchColumn() >= FAIL_MAX_ALL;
}

function guard(PDO $pdo, string $name = ''): void
{
    if (blocked($pdo, $name)) fail(429, 'Çok fazla hatalı deneme. 15 dakika sonra tekrar deneyin.');
}

function record_fail(PDO $pdo, string $name = ''): void
{
    $pdo->prepare('INSERT INTO attempts (ip, name, at) VALUES (?, ?, ?)')->execute([client_ip(), $name, time()]);
    usleep(random_int(200000, 400000)); // kaba kuvveti yavaşlat
}

/** Sabit süreli doğrulama: biçim yanlışsa ya da kullanıcı yoksa da bcrypt çalışır (zamanlamadan bilgi sızmaz) */
function verify(string $given, ?string $hash): bool
{
    static $dummy = '$2y$10$mTG2pwEJOFAXkbKrBqwDh.GrkLq520yzD1DHVBdYBF4U/qX0MFoK2';
    $wellFormed = preg_match(HEX64, $given) === 1;
    $ok = password_verify($wellFormed ? $given : str_repeat('0', 64), $hash ?? $dummy);
    return $ok && $wellFormed && $hash !== null;
}

function issue_token(PDO $pdo, int $userId, string $device): string
{
    $token = rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '=');
    $pdo->prepare('DELETE FROM tokens WHERE last_seen < ?')->execute([time() - TOKEN_IDLE_DAYS * 86400]);
    $pdo->prepare('INSERT INTO tokens (hash, user_id, device, created, last_seen) VALUES (?, ?, ?, ?, ?)')
        ->execute([hash('sha256', $token), $userId, $device, time(), time()]);
    return $token;
}

function find_user(PDO $pdo, string $name): ?array
{
    $q = $pdo->prepare('SELECT * FROM users WHERE name = ?');
    $q->execute([$name]);
    $u = $q->fetch();
    return $u ?: null;
}

function auth_user(PDO $pdo): array
{
    $h = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if ($h === '' && function_exists('apache_request_headers')) {
        foreach (apache_request_headers() as $k => $v) {
            if (strcasecmp((string)$k, 'Authorization') === 0) $h = (string)$v;
        }
    }
    // Bazı hostingler Authorization başlığını iletmez; yedek başlık
    if ($h === '') $h = $_SERVER['HTTP_X_DA_TOKEN'] ?? '';
    if (!preg_match('/^(?:Bearer\s+)?([A-Za-z0-9_-]{40,100})$/', trim((string)$h), $m)) fail(401, 'Oturum açılmamış');
    $q = $pdo->prepare('SELECT t.user_id, t.device, t.hash, t.last_seen, u.rev, u.name, u.admin, u.auth FROM tokens t JOIN users u ON u.id = t.user_id WHERE t.hash = ?');
    $q->execute([hash('sha256', $m[1])]);
    $row = $q->fetch();
    if (!$row || (int)$row['last_seen'] < time() - TOKEN_IDLE_DAYS * 86400) {
        if ($row) $pdo->prepare('DELETE FROM tokens WHERE hash = ?')->execute([$row['hash']]);
        fail(401, 'Oturum geçersiz; yeniden giriş yapın');
    }
    if ((int)$row['last_seen'] < time() - 60) {
        $pdo->prepare('UPDATE tokens SET last_seen = ? WHERE hash = ?')->execute([time(), $row['hash']]);
    }
    return $row;
}

/** Hassas işlemlerde (parola / kurtarma anahtarı değiştirme) mevcut parola yeniden doğrulanır */
function reauth(PDO $pdo, array $me, $given): void
{
    guard($pdo, $me['name']);
    if (!verify(is_string($given) ? $given : '', $me['auth'])) {
        record_fail($pdo, $me['name']);
        fail(403, 'Mevcut parola yanlış');
    }
}

// ---------------------------------------------------------------------------
// İki adımlı doğrulama (TOTP, RFC 6238): iPhone Şifreler, Google Authenticator vb. 6 haneli kodlar

function base32_encode(string $bin): string
{
    $alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    $bits = '';
    foreach (str_split($bin) as $ch) $bits .= str_pad(decbin(ord($ch)), 8, '0', STR_PAD_LEFT);
    $out = '';
    foreach (str_split($bits, 5) as $chunk) $out .= $alphabet[bindec(str_pad($chunk, 5, '0'))];
    return $out;
}

function base32_decode(string $s): string
{
    $alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    $bits = '';
    foreach (str_split(strtoupper($s)) as $ch) {
        $i = strpos($alphabet, $ch);
        if ($i === false) return '';
        $bits .= str_pad(decbin($i), 5, '0', STR_PAD_LEFT);
    }
    $out = '';
    foreach (str_split($bits, 8) as $byte) if (strlen($byte) === 8) $out .= chr(bindec($byte));
    return $out;
}

function totp_at(string $secretB32, int $step): string
{
    $h = hash_hmac('sha1', pack('J', $step), base32_decode($secretB32), true);
    $o = ord($h[19]) & 0xf;
    $n = ((ord($h[$o]) & 0x7f) << 24) | (ord($h[$o + 1]) << 16) | (ord($h[$o + 2]) << 8) | ord($h[$o + 3]);
    return str_pad((string)($n % 1000000), 6, '0', STR_PAD_LEFT);
}

/** Kod doğruysa kullanılan zaman adımını döner (±30 sn tolerans); aynı kod ikinci kez kullanılamaz */
function totp_check(?string $secret, $code, int $last): ?int
{
    if (!$secret || !is_string($code) || !preg_match('/^\d{6}$/', $code)) return null;
    $now = intdiv(time(), 30);
    foreach ([0, -1, 1] as $d) {
        $step = $now + $d;
        if ($step > $last && hash_equals(totp_at($secret, $step), $code)) return $step;
    }
    return null;
}

/** Cihaz kimliği: oturum özetinin ilk 16 karakteri (oturum anahtarının kendisi değil) */
function device_id(string $hash): string
{
    return substr($hash, 0, 16);
}

// ---------------------------------------------------------------------------

security_headers();
cors($ALLOWED_ORIGINS);
$action = is_string($_GET['a'] ?? null) ? $_GET['a'] : 'durum';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method !== 'GET' && $method !== 'POST') fail(405, 'İzin verilmeyen yöntem');
if ($action !== 'durum' && $method !== 'POST') fail(405, 'Yalnızca POST');

try {
    $DATA_DIR = data_dir($DATA_DIR);
    $pdo = db($DATA_DIR, $DB);

    switch ($action) {
        case 'durum': {
            $setup = has_account($pdo);
            if (!$setup) setup_code($DATA_DIR);
            respond(200, ['ok' => true, 'app' => 'ders-asistani', 'api' => API_VERSION, 'setup' => $setup, 'db' => db_kind($pdo), 'https' => is_https(), 'guncel' => PHP_VERSION_ID >= MIN_PHP]);
        }

        // Hesap açma: yalnızca sunucuda hiç hesap yokken ve kurulum koduyla (tek kullanıcılık sunucu)
        case 'kayit': {
            $b = body();
            guard($pdo);
            if (has_account($pdo)) {
                record_fail($pdo);
                fail(403, 'Bu sunucu kişiye özeldir; yeni hesap açılamaz.');
            }
            $expected = setup_code($DATA_DIR);
            if ($expected === '' || !hash_equals($expected, norm_code($b['code'] ?? null))) {
                record_fail($pdo);
                fail(403, 'Kurulum kodu yanlış. Kod, hosting panelindeki Dosya Yöneticisi\'nde veri klasöründeki KURULUM-KODU.txt dosyasındadır.');
            }
            $name = username($b['user'] ?? null);
            $k = key_fields($b);
            $r = ['auth' => str($b['rauth'] ?? null, 64, 'rauth', HEX64), 'wrap' => str($b['rwrap'] ?? null, 200, 'rwrap', B64)];
            $pdo->beginTransaction();
            // Aynı anda gelen iki kayıt isteği sırayla işlenir (MySQL'de adlandırılmış kilit; SQLite yazmaları zaten sıralar)
            if (db_kind($pdo) === 'mysql' && (int)$pdo->query("SELECT GET_LOCK('ders_asistani_kayit', 10)")->fetchColumn() !== 1) fail(503, 'Sunucu meşgul, tekrar deneyin');
            $pdo->prepare('INSERT INTO users (name, salt, kdf, auth, wrap, rauth, rwrap, admin, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
                ->execute([$name, $k['salt'], $k['kdf'], password_hash($k['auth'], PASSWORD_DEFAULT), $k['wrap'], password_hash($r['auth'], PASSWORD_DEFAULT), $r['wrap'], 1, time()]);
            $id = (int)$pdo->lastInsertId();
            // Aynı anda gelen iki istekten yalnızca biri hesap açabilir
            if ((int)$pdo->query('SELECT COUNT(*) FROM users')->fetchColumn() !== 1) {
                $pdo->rollBack();
                fail(403, 'Bu sunucu kişiye özeldir; yeni hesap açılamaz.');
            }
            $token = issue_token($pdo, $id, device_name($b['device'] ?? null));
            $pdo->commit();
            @unlink("$DATA_DIR/KURULUM-KODU.txt");
            respond(200, ['ok' => true, 'token' => $token, 'admin' => true]);
        }

        // Anahtar türetmek için tuz bilgisi. Bilinmeyen kullanıcı adına da tutarlı sahte bir tuz döner,
        // böylece kullanıcı adının var olup olmadığı anlaşılmaz.
        case 'on-giris': {
            $b = body();
            $name = username($b['user'] ?? null);
            $u = find_user($pdo, $name);
            if (!$u) {
                $fake = base64_encode(substr(hash_hmac('sha256', 'salt:' . $name, server_secret($pdo), true), 0, 16));
                respond(200, ['ok' => true, 'salt' => $fake, 'kdf' => 'pbkdf2-sha256-600000']);
            }
            respond(200, ['ok' => true, 'salt' => $u['salt'], 'kdf' => $u['kdf']]);
        }

        case 'giris': {
            $b = body();
            $name = username($b['user'] ?? null);
            guard($pdo, $name);
            $u = find_user($pdo, $name);
            if (!verify(is_string($b['auth'] ?? null) ? $b['auth'] : '', $u['auth'] ?? null)) {
                record_fail($pdo, $name);
                fail(403, 'Kullanıcı adı ya da parola yanlış');
            }
            if (!empty($u['totp'])) {
                $kod = $b['kod'] ?? null;
                if ($kod === null || $kod === '') respond(403, ['ok' => false, 'error' => 'İki adımlı doğrulama kodunu girin', 'iki_adim' => true]);
                $step = totp_check($u['totp'], $kod, (int)$u['totp_last']);
                if ($step === null) {
                    record_fail($pdo, $name);
                    respond(403, ['ok' => false, 'error' => 'Doğrulama kodu yanlış ya da süresi geçmiş', 'iki_adim' => true]);
                }
                $pdo->prepare('UPDATE users SET totp_last = ? WHERE id = ?')->execute([$step, $u['id']]);
            }
            if (password_needs_rehash($u['auth'], PASSWORD_DEFAULT)) {
                $pdo->prepare('UPDATE users SET auth = ? WHERE id = ?')->execute([password_hash($b['auth'], PASSWORD_DEFAULT), $u['id']]);
            }
            $token = issue_token($pdo, (int)$u['id'], device_name($b['device'] ?? null));
            respond(200, ['ok' => true, 'token' => $token, 'wrap' => $u['wrap'], 'admin' => (bool)$u['admin']]);
        }

        // Parola unutuldu, 1. adım: kurtarma anahtarı doğruysa onunla kilitli veri anahtarı verilir
        case 'kurtar-on': {
            $b = body();
            $name = username($b['user'] ?? null);
            guard($pdo, $name);
            $u = find_user($pdo, $name);
            if (!verify(is_string($b['rauth'] ?? null) ? $b['rauth'] : '', $u['rauth'] ?? null)) {
                record_fail($pdo, $name);
                fail(403, 'Kullanıcı adı ya da kurtarma anahtarı yanlış');
            }
            respond(200, ['ok' => true, 'rwrap' => $u['rwrap']]);
        }

        // Parola unutuldu, 2. adım: yeni parola kaydedilir, tüm eski oturumlar kapanır
        case 'kurtar': {
            $b = body();
            $name = username($b['user'] ?? null);
            guard($pdo, $name);
            $u = find_user($pdo, $name);
            if (!verify(is_string($b['rauth'] ?? null) ? $b['rauth'] : '', $u['rauth'] ?? null)) {
                record_fail($pdo, $name);
                fail(403, 'Kullanıcı adı ya da kurtarma anahtarı yanlış');
            }
            $k = key_fields($b);
            $pdo->beginTransaction();
            // Kurtarma anahtarı (120 bit) iki adımlı doğrulamanın yerine de geçer: telefon kaybolduysa
            // kodlar da gitmiş olabilir. Doğrulama kapanır; kullanıcı yeniden açar.
            $pdo->prepare('UPDATE users SET salt = ?, kdf = ?, auth = ?, wrap = ?, totp = NULL, totp_pending = NULL WHERE id = ?')
                ->execute([$k['salt'], $k['kdf'], password_hash($k['auth'], PASSWORD_DEFAULT), $k['wrap'], $u['id']]);
            $pdo->prepare('DELETE FROM tokens WHERE user_id = ?')->execute([$u['id']]);
            $token = issue_token($pdo, (int)$u['id'], device_name($b['device'] ?? null));
            $pdo->commit();
            respond(200, ['ok' => true, 'token' => $token, 'admin' => (bool)$u['admin'], 'iki_adim_kapandi' => !empty($u['totp'])]);
        }

        // Parola değiştir (mevcut parola gerekir); diğer cihazların oturumu kapanır
        case 'parola': {
            $me = auth_user($pdo);
            $b = body();
            reauth($pdo, $me, $b['current'] ?? null);
            $k = key_fields($b);
            $pdo->beginTransaction();
            $pdo->prepare('UPDATE users SET salt = ?, kdf = ?, auth = ?, wrap = ? WHERE id = ?')
                ->execute([$k['salt'], $k['kdf'], password_hash($k['auth'], PASSWORD_DEFAULT), $k['wrap'], $me['user_id']]);
            $q = $pdo->prepare('DELETE FROM tokens WHERE user_id = ? AND hash <> ?');
            $q->execute([$me['user_id'], $me['hash']]);
            $pdo->commit();
            respond(200, ['ok' => true, 'closed' => $q->rowCount()]);
        }

        // Yeni kurtarma anahtarı (mevcut parola gerekir); eskisi geçersiz olur
        case 'kurtarma-yenile': {
            $me = auth_user($pdo);
            $b = body();
            reauth($pdo, $me, $b['current'] ?? null);
            $rauth = str($b['rauth'] ?? null, 64, 'rauth', HEX64);
            $rwrap = str($b['rwrap'] ?? null, 200, 'rwrap', B64);
            $pdo->prepare('UPDATE users SET rauth = ?, rwrap = ? WHERE id = ?')->execute([password_hash($rauth, PASSWORD_DEFAULT), $rwrap, $me['user_id']]);
            respond(200, ['ok' => true]);
        }

        // İki adımlı doğrulamayı aç, 1. adım: gizli anahtar üretilir (henüz etkin değil)
        case 'iki-adim-baslat': {
            $me = auth_user($pdo);
            $b = body();
            reauth($pdo, $me, $b['current'] ?? null);
            $secret = base32_encode(random_bytes(20));
            $pdo->prepare('UPDATE users SET totp_pending = ? WHERE id = ?')->execute([$secret, $me['user_id']]);
            respond(200, ['ok' => true, 'secret' => $secret]);
        }

        // 2. adım: doğrulama uygulamasındaki ilk kod doğruysa etkinleşir
        case 'iki-adim-onayla': {
            $me = auth_user($pdo);
            $b = body();
            guard($pdo, $me['name']);
            $q = $pdo->prepare('SELECT totp_pending FROM users WHERE id = ?');
            $q->execute([$me['user_id']]);
            $step = totp_check($q->fetchColumn() ?: null, $b['kod'] ?? null, 0);
            if ($step === null) {
                record_fail($pdo, $me['name']);
                fail(403, 'Kod yanlış. Telefonun saatinin doğru olduğundan emin olup yeni kodu girin.');
            }
            $pdo->prepare('UPDATE users SET totp = totp_pending, totp_pending = NULL, totp_last = ? WHERE id = ?')->execute([$step, $me['user_id']]);
            respond(200, ['ok' => true]);
        }

        // Kapat: mevcut parola ve geçerli bir kod gerekir
        case 'iki-adim-kapat': {
            $me = auth_user($pdo);
            $b = body();
            reauth($pdo, $me, $b['current'] ?? null);
            $q = $pdo->prepare('SELECT totp, totp_last FROM users WHERE id = ?');
            $q->execute([$me['user_id']]);
            $u = $q->fetch();
            if (!empty($u['totp']) && totp_check($u['totp'], $b['kod'] ?? null, (int)$u['totp_last']) === null) {
                record_fail($pdo, $me['name']);
                fail(403, 'Doğrulama kodu yanlış');
            }
            $pdo->prepare('UPDATE users SET totp = NULL, totp_pending = NULL WHERE id = ?')->execute([$me['user_id']]);
            respond(200, ['ok' => true]);
        }

        // Sunucudaki değişiklikleri al: since'ten sonraki kayıtlar
        case 'al': {
            $me = auth_user($pdo);
            $b = body();
            $since = is_int($b['since'] ?? null) ? max(0, $b['since']) : 0;
            $q = $pdo->prepare('SELECT coll, id, data, updated, rev FROM records WHERE user_id = ? AND rev > ? ORDER BY rev LIMIT ' . PULL_LIMIT);
            $q->execute([$me['user_id'], $since]);
            $rows = $q->fetchAll();
            $out = [];
            $last = $since;
            foreach ($rows as $r) {
                $out[] = ['c' => $r['coll'], 'i' => $r['id'], 'd' => $r['data'], 'u' => (int)$r['updated']];
                $last = (int)$r['rev'];
            }
            $more = count($rows) === PULL_LIMIT;
            respond(200, ['ok' => true, 'rev' => $more ? $last : max($last, (int)$me['rev']), 'more' => $more, 'changes' => $out]);
        }

        // Değişiklikleri gönder. Aynı kayıt sunucuda daha yeniyse sunucudaki korunur.
        case 'gonder': {
            $me = auth_user($pdo);
            $b = body();
            $changes = $b['changes'] ?? null;
            if (!is_array($changes) || !array_is_list_compat($changes) || count($changes) > MAX_CHANGES) fail(400, 'Geçersiz değişiklik listesi');
            $nowMs = (int)(microtime(true) * 1000);
            $incoming = 0;
            foreach ($changes as $c) $incoming += is_array($c) && is_string($c['d'] ?? null) ? strlen($c['d']) : 0;
            $q = $pdo->prepare('SELECT COALESCE(SUM(LENGTH(data)), 0) FROM records WHERE user_id = ?');
            $q->execute([$me['user_id']]);
            if ((int)$q->fetchColumn() + $incoming > MAX_USER_BYTES) fail(507, 'Hesabın sunucudaki alanı doldu');
            $pdo->beginTransaction();
            $q = $pdo->prepare('SELECT updated FROM records WHERE user_id = ? AND coll = ? AND id = ?');
            $up = $pdo->prepare((db_kind($pdo) === 'mysql' ? 'REPLACE' : 'INSERT OR REPLACE') . ' INTO records (user_id, coll, id, data, updated, rev, device) VALUES (?, ?, ?, ?, ?, ?, ?)');
            // MySQL'de iki cihaz aynı anda gönderirse sıra numarası çakışmasın diye kullanıcı satırı kilitlenir
            $rq = $pdo->prepare('SELECT rev FROM users WHERE id = ?' . (db_kind($pdo) === 'mysql' ? ' FOR UPDATE' : ''));
            $rq->execute([$me['user_id']]);
            $rev = (int)$rq->fetchColumn();
            $applied = 0;
            $skipped = 0;
            foreach ($changes as $c) {
                if (!is_array($c)) fail(400, 'Geçersiz değişiklik');
                $coll = str($c['c'] ?? null, 20, 'c', '/^[A-Za-z]+$/');
                $id = str($c['i'] ?? null, 300, 'i');
                $data = $c['d'] ?? null;
                if ($data !== null && (!is_string($data) || strlen($data) > MAX_RECORD || !preg_match(B64, $data))) fail(400, 'Geçersiz kayıt');
                // Saati ileride olan bir cihaz kayıtları "kilitleyemesin"
                $u = min(max(0, is_int($c['u'] ?? null) ? $c['u'] : 0), $nowMs + CLOCK_SKEW_MS);
                $q->execute([$me['user_id'], $coll, $id]);
                $cur = $q->fetchColumn();
                if ($cur !== false && (int)$cur > $u) {
                    $skipped++;
                    continue;
                }
                $rev++;
                $up->execute([$me['user_id'], $coll, $id, $data, $u, $rev, device_id($me['hash'])]);
                $applied++;
            }
            $pdo->prepare('UPDATE users SET rev = ? WHERE id = ?')->execute([$rev, $me['user_id']]);
            $pdo->commit();
            respond(200, ['ok' => true, 'rev' => $rev, 'applied' => $applied, 'skipped' => $skipped]);
        }

        case 'cihazlar': {
            $me = auth_user($pdo);
            $q = $pdo->prepare('SELECT hash, device, created, last_seen FROM tokens WHERE user_id = ? ORDER BY last_seen DESC');
            $q->execute([$me['user_id']]);
            $t = $pdo->prepare('SELECT totp IS NOT NULL FROM users WHERE id = ?');
            $t->execute([$me['user_id']]);
            respond(200, ['ok' => true, 'admin' => (bool)$me['admin'], 'iki_adim' => (bool)$t->fetchColumn(), 'devices' => array_map(function ($r) use ($me) {
                return ['id' => device_id($r['hash']), 'device' => $r['device'], 'created' => (int)$r['created'], 'lastSeen' => (int)$r['last_seen'], 'current' => $r['hash'] === $me['hash']];
            }, $q->fetchAll())]);
        }

        // Kaybolan/çalınan bir cihazın oturumunu kapatır
        case 'cihaz-kaldir': {
            $me = auth_user($pdo);
            $b = body();
            $id = str($b['id'] ?? null, 16, 'id', '/^[0-9a-f]{16}$/');
            $q = $pdo->prepare('DELETE FROM tokens WHERE user_id = ? AND substr(hash, 1, 16) = ?');
            $q->execute([$me['user_id'], $id]);
            respond(200, ['ok' => true, 'removed' => $q->rowCount()]);
        }

        case 'cikis': {
            $me = auth_user($pdo);
            $pdo->prepare('DELETE FROM tokens WHERE hash = ?')->execute([$me['hash']]);
            respond(200, ['ok' => true]);
        }

        default:
            fail(404, 'Bilinmeyen işlem');
    }
} catch (Throwable $e) {
    if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
    error_log('Ders Asistanı: ' . get_class($e) . ' ' . $e->getMessage());
    fail(500, 'Sunucu hatası');
}

/** array_is_list (PHP 8.1+) yedeği */
function array_is_list_compat(array $a): bool
{
    $i = 0;
    foreach ($a as $k => $_) {
        if ($k !== $i++) return false;
    }
    return true;
}
