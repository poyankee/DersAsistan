# Güvenlik incelemesi (v0.11, hesap sistemi v0.24)

Bu belge, telefon ↔ tablet eşitleme ve uygulama içi güncelleme eklenirken yapılan güvenlik incelemesini,
bulunan sorunları, yapılan düzeltmeleri ve kalan riskleri özetler.

## Neyi koruyoruz?

Öğrenci adları, veli telefonları, ders notları, ödemeler ve kişisel ödemeler (Ödemelerim).
Saldırgan olarak şunlar düşünüldü:

1. **Sunucu adresini bulan herhangi biri** (internetten tarama yapan botlar dahil)
2. **Hosting firması / sunucu dosyalarına erişen biri** (ör. hosting hesabı ele geçirilirse)
3. **Ağı dinleyen biri** (ortak Wi-Fi)
4. **Telefonu kaybolan ya da çalınan cihaz**
5. **Güncelleme kanalına zararlı paket sokmaya çalışan biri**

## Alınan önlemler

### Veri gizliliği (uçtan uca şifreleme)
- Her kayıt cihazda **AES-256-GCM** ile şifrelenir. Şifreleyen **veri anahtarı** (256 bit) ilk cihazda rastgele üretilir
  ve sunucuya hiçbir zaman açık hâlde gitmez.
- Sunucuda veri anahtarının yalnızca iki **kilitli kopyası** durur:
  1. **Parolayla kilitli:** parola → PBKDF2-SHA256 (600.000 tekrar) → kilit anahtarı + ayrı bir giriş doğrulama değeri.
  2. **Kurtarma anahtarıyla kilitli:** 24 karakterlik (120 bit) rastgele kurtarma anahtarı → aynı yöntem.
  Parola ve kurtarma anahtarı sunucuya gitmez; sunucu yalnızca doğrulama değerlerinin **bcrypt** özetini tutar.
- Parola değişince veriler yeniden şifrelenmez, yalnızca kilit yenilenir; diğer cihazların oturumu kapanır.
- Her şifreli kayıt kendi koleksiyon/kimlik bilgisine bağlıdır (AEAD ek verisi): bir kaydın şifreli içeriği başka bir
  kaydın yerine konamaz. Veri anahtarının kilitli kopyaları da kullanıcı adına bağlıdır.
- **Silmeler de şifreli bir işaretle** gönderilir: sunucuya erişen biri kayıt silemez; şifresiz silme istekleri yok sayılır.
- Doğrulanamayan (sahte/bozuk) kayıtlar uygulanmaz ve eşitlemeyi kilitlemez.
- Parola kuralı: en az 10 karakter, en az 5 farklı karakter, kullanıcı adını içeremez, yaygın parolalar
  (parola, şifre, qwerty, takım adları, 123456… ve bunların sayı eklenmiş hâlleri) reddedilir.

### Hesaplar
- **Sunucu kişiye özeldir (tek hesap).** Hesap yalnızca hosting panelinden görülebilen `KURULUM-KODU.txt` dosyasındaki
  12 karakterlik kodla açılır. Hesap açılınca dosya silinir ve **yeni hesap açmak tamamen kapanır** (davet sistemi yok;
  aynı anda gelen iki kayıt isteğinden yalnızca biri geçer).
- **Web / iPhone sürümü kilitlidir:** hesapla giriş yapılmadan hiçbir ekran açılmaz. Çıkış yapılınca ya da oturum başka
  cihazdan kapatılınca o cihazdaki tüm veriler silinir.
- Telefon ve tablet aynı hesabı kullanır; her cihazın ayrı oturumu vardır ve Ayarlar → Hesap ve eşitleme'den kapatılabilir.
- Hassas işlemler (parola değiştirme, yeni kurtarma anahtarı) oturum açıkken bile **mevcut parolayı yeniden ister**.

### Sunucu
- **Kaba kuvvete karşı:** 15 dakikada bir IP'den 10, bir hesaba 20, toplamda 100 hatalı deneme (giriş, kayıt, kurtarma,
  parola değiştirme); her hatalı denemede gecikme.
- **Kullanıcı adı sızdırmama:** Bilinmeyen kullanıcı adına da tutarlı sahte bir tuz döner; hatalı girişte mesaj ve süre aynıdır
  (biçimi bozuk değerlerde de bcrypt çalışır).
- **Oturumlar:** 256 bit rastgele anahtar; sunucuda yalnızca SHA-256 özeti tutulur. 180 gün kullanılmayan oturum kapanır.
  Kaybolan cihaz Bağlı cihazlar → **Kaldır** ile anında devre dışı bırakılır.
- **SQL enjeksiyonu:** Tüm sorgular parametreli (gerçek hazırlanmış ifadeler); koleksiyon adı yalnızca harf, kayıt verisi
  yalnızca base64; kullanıcı adında tırnak/denetim karakteri kabul edilmez.
- **İstek sınırları:** Yalnızca `application/json`; istek en fazla 20 MB, kayıt en fazla 2 MB, istekte en fazla 5000 değişiklik,
  hesap başına en fazla 500 MB; JSON derinliği sınırlı; tür denetimi katı (sayı beklenen yere dizi verilemez).
- **Saat sapması:** Saati ileride olan bir cihaz kayıtları "kilitleyemez" (en fazla 2 dk ileri kabul edilir).
- **Veri dosyası:** Mümkünse hosting ev klasöründe, **web kökünün dışında** (`~/ders-asistani-veri`); olmazsa web'e kapalı
  klasörde. Dosya adı tahmin edilemez (`ders-<32 hex>.sqlite`), izinler 0600/0700. Silinen kayıtlar dosyada
  üzerine yazılır (`secure_delete`).
- **Web'e açık dosyalar:** `.htaccess` her şeyi kapatıp yalnızca `api.php` ve `index.html`'e izin verir; klasör listeleme kapalı;
  yalnızca GET/POST/OPTIONS; HTTPS'e yönlendirme.
- **Başlıklar:** `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, kısıtlayıcı CSP,
  `Cross-Origin-Resource-Policy`, HTTPS'te HSTS; PHP sürümü gizlenir; arama motorlarına kapalı.
- **Yalnızca POST:** Veri uçları GET ile çalışmaz; tarayıcıdan izinli kaynaklar dışında CORS izni yok.

### PHP açıklarına karşı (2024–2026)
Son yıllarda PHP'de çıkan önemli açıkların çoğu şu bölgelerdeydi: form/çok parçalı (multipart) istek ayrıştırıcısı
(ör. CVE-2024-8925), dosya yükleme, uzak URL açma (`http://` akışları, ör. CVE-2025-1219/1861), `password_verify`'a
boş bayt (CVE-2024-3096), Windows'ta PHP-CGI (CVE-2024-4577) ve SOAP/LDAP gibi eklentiler. Önlemler:

| Bölge | Önlem |
|---|---|
| Form / multipart ayrıştırıcısı | `enable_post_data_reading = Off`, `file_uploads = Off` (`.user.ini` + `.htaccess`); sunucu yalnızca JSON'u kendisi okur, başka türdeki istekleri 415 ile reddeder |
| Uzak URL açma | `allow_url_fopen = Off`, `allow_url_include = Off`; kod dışarıya hiç istek yapmaz |
| `password_verify` boş bayt | Doğrulama değeri önce 64 haneli onaltılık biçim için denetlenir |
| PHP-CGI (Windows) | Sunucu Linux hostingde çalışır; CGI üzerinden argüman kabul edilmez |
| SOAP, LDAP, XML, oturum (session), `unserialize` | Hiç kullanılmaz |
| Hata mesajları | `display_errors = Off`, ayrıntı yalnızca sunucu günlüğüne |
| Eski PHP | Uygulama sunucudaki PHP 8.3'ten eskiyse uyarı gösterir (sürüm numarası dışarıya söylenmez) |

En önemli önlem yine de **PHP'nin güncel tutulmasıdır**: hosting panelinden PHP 8.3 ya da daha yenisini seçin.

### Bağlantı
- Uygulama internetteki sunucular için **yalnızca HTTPS** kabul eder (yerel ağ adresleri hariç). Android tarafında
  şifresiz trafik kapalıdır. Sunucu HTTPS'e yönlendirir; HTTPS açık değilse uygulama uyarır.

### Android
- `FileProvider` yalnızca önbellek klasörünü paylaşır (önceden tüm harici depolama tanımlıydı).
- Android/Google yedeğine eşitleme anahtarı ve oturum **dahil edilmez** (veriler yedeklenmeye devam eder).
- Sayfaya CSP eklendi (eklenti, çerçeve, form gönderimi kapalı); kodda `innerHTML`/`eval` gibi riskli kullanım yok.
- İçe aktarılan dosyalar (.xls, .ics, .zip) yalnızca metin olarak işlenir, betik çalıştırılmaz.

### İki adımlı doğrulama (TOTP)
- Ayarlar → Hesap ve eşitleme → **İki adımlı doğrulama**: açıldığında girişte parolanın yanında doğrulama uygulamasının
  (iPhone **Parolalar** uygulaması, Google Authenticator vb.) 6 haneli kodu da istenir. Parolanız ele geçirilse bile
  telefonunuz olmadan hesaba girilemez.
- Standart RFC 6238 (30 sn, 6 hane). Yalnızca ±30 sn saat farkı kabul edilir; **aynı kod ikinci kez kullanılamaz**
  (araya girip kodu yakalayan biri tekrar kullanamaz). Kod sorulana kadar sunucu oturum ve şifreli anahtar vermez.
- Açmak, kapatmak ve gizli anahtarı görmek parolanın yeniden girilmesini ister; kapatmak ayrıca geçerli kod ister.
- Hatalı kodlar parola denemeleriyle aynı kaba kuvvet sınırına sayılır.
- Telefon kaybolursa **kurtarma anahtarıyla** giriş yapılır; bu, iki adımlı doğrulamayı kapatır (sonra yeniden açın).

### iPhone / web uygulaması (app.poyrazdogan.com)
- Uygulama Safari'den **Ana Ekrana Ekle** ile kurulur; tüm veriler yine telefonda durur, sunucuya yalnızca şifreli kopya gider.
- **Sıkı içerik güvenliği politikası (CSP):** sayfa yalnızca kendi dosyalarını çalıştırabilir ve yalnızca kendi sunucusuyla
  (`api.poyrazdogan.com`) konuşabilir. Dışarıdan betik, çerçeve, form gönderimi, eklenti yasak. Biri sayfaya kod sokmayı
  başarsa bile verileri başka bir adrese gönderemez. Uçtan uca testler bu politika altında çalışır; ihlal testi bozar.
- **HSTS, X-Frame-Options, nosniff, Referrer-Policy: no-referrer, Permissions-Policy, COOP/CORP** başlıkları;
  yalnızca HTTPS, yalnızca GET; klasörde PHP çalıştırılması kapalı (biri dosya yüklese bile çalışmaz).
- Çevrimdışı çalışma için servis çalışanı (service worker) yalnızca kendi dosyalarını önbelleğe alır; **hesap ve veri
  istekleri hiçbir zaman önbelleğe alınmaz**. Her sürümde önbellek adı değişir, eski dosyalar atılır.
- API sunucusu yalnızca `https://app.<alan adı>` adresine CORS izni verir.
- **Günlük bütünlük denetimi:** her pakette dosyaların SHA-256 listesi (`butunluk.json`) vardır. GitHub her gün ve her
  derlemeden sonra canlı sitedeki **her dosyayı** indirip Releases'te yayımlanmış listeyle karşılaştırır, güvenlik
  başlıklarını da denetler. Tek bir bayt değişse iş başarısız olur ve GitHub size **e-posta** gönderir.
- Web yükleme için ayrı bir FTP hesabı kullanılır; bu hesap yalnızca `app` klasörünü görür.

### Güncellemeler
- Güncellemeler önce kendi sunucumuzdan (`api.poyrazdogan.com/guncelleme`), olmazsa GitHub'dan **HTTPS** ile indirilir.
- **Sürüm dosyası dijital olarak imzalıdır (ECDSA P-256).** Gizli anahtar yalnızca derleme ortamında durur; uygulama içine
  gömülü açık anahtarla doğrulanmayan sürüm dosyası reddedilir. Böylece hosting, FTP hesabı ya da sunucu ele geçirilse bile
  **sahte güncelleme kurulamaz**. Arayüz paketi, imzalı sürüm dosyasındaki **SHA-256** ile doğrulanır.
- FTP hesabı yalnızca `guncelleme` klasörünü görür; aktarım şifreli (FTPS) yapılır. İmza anahtarının açık kısmı depoda
  (`.github/guncelleme-anahtari.pub`) kayıtlıdır; anahtar değişirse derleme durur.
- Sürüm bilgisinde yalnızca beklenen biçimdeki dosya adları/etiketler kabul edilir.
- Paket içindeki dosyalar paket klasörünün dışına yazılamaz (`../`, mutlak yol vb. reddedilir).
- Yeni paket üç açılışta onaylanmazsa önceki pakete dönülür; yeni bir APK kurulunca indirilmiş paketler bırakılır.
- APK güncellemeleri Android tarafından **imza kontrolünden** geçer: yalnızca aynı anahtarla imzalı APK üzerine kurulur.

### Bağımlılıklar
- `npm audit`: `@capacitor/android` (kritik: uzak içeriğin uygulama kaynağında yüklenebilmesi) **6.2.3**'e,
  `fflate` (bozuk zip ile sonsuz döngü) **0.8.3**'e güncellendi. Uygulamaya giren pakette bilinen açık kalmadı.
  Yalnızca derleme aracındaki (`@capacitor/cli` → `tar`) bir uyarı var; telefona giden koda dahil değil.

## Testler

Her derlemede otomatik çalışır:

- `server/guvenlik.test.ts` — gerçek PHP sunucusuna 22 senaryo: ikinci hesap açma (tek kullanıcılık), kaldırılan davet ucunun kapalı olması, yanlış kurtarma anahtarı, parolasız parola değiştirme, JSON dışı (form/multipart) istek, uygulama ↔ sunucu hesap akışı (kayıt → giriş → parola değiştirme → kurtarma; sunucu dosyasında anahtar/parola bulunmadığı denetlenir), kurulumu kodsuz/yanlış kodla ele geçirme,
  kurulum kodu ve parola kaba kuvveti, oturumsuz/sahte oturumla erişim, SQL enjeksiyonu, şifresiz veri gönderme,
  aşırı büyük istek, ileri saatli kayıt kilitleme, kullanıcı adı tespiti, kaybolan cihazı kaldırma, CORS, güvenlik başlıkları,
  iki adımlı doğrulama (kodsuz/yanlış/eski/tekrar kullanılan kod, kurtarma anahtarıyla kapatma), eski veritabanının güncellenmesi.
- `src/lib/guvenlik.test.ts` — sunucuya erişen birinin kayıt silmesi/sahte kayıt eklemesi/şifreli kayıtları yer
  değiştirmesi, yanlış anahtar, şifreli silme işaretleri, HTTPS zorunluluğu, güncelleme paketi ve dosya yolu denetimleri.
- `src/lib/sync.test.ts` — şifreleme ve anahtar türetme.
- `e2e/run.mjs` — iki tarayıcı (iki cihaz) gerçek sunucu üzerinden eşitlenir; sunucudaki dosyada düz metin bulunmadığı denetlenir.

## Kalan riskler ve öneriler

| Risk | Açıklama | Öneri |
|---|---|---|
| **Parola unutulursa** | Kurtarma anahtarıyla yeni parola belirlenir. İkisi birden kaybolursa sunucudaki kopya açılamaz (tasarım gereği); cihazlardaki veriler durur. | Kurtarma anahtarını kağıda yazıp saklayın. |
| **Zayıf parola + sunucu dosyası ele geçirilirse** | Saldırgan çevrimdışı parola tahmini yapabilir (600.000 tekrarlı PBKDF2 bunu yavaşlatır, engellemez). | Uzun bir parola seçin (ör. 4 kelimelik bir cümle). |
| **GitHub hesabı ele geçirilirse** | Saldırgan derleme ortamına erişip zararlı bir güncelleme yayınlayabilir. | GitHub hesabınızda **iki adımlı doğrulamayı (2FA)** açın. |
| **Telefon kilidi açık şekilde çalınırsa** | Uygulamadaki veriler görülebilir. | Telefonda ekran kilidi kullanın; uygulamada PIN kilidini açın; çalınan cihazı Bağlı cihazlar'dan kaldırın. |
| **Kötü niyetli sunucu** | Kayıtların eski bir sürümünü geri gönderebilir ya da veri vermeyebilir (okuyamaz, değiştiremez). | Hosting hesabınızın parolasını güçlü tutun, panelde 2FA varsa açın. |
| **Görev ekleri** | Dosya/fotoğraf ekleri yalnızca cihazda durur, yedeğe ve eşitlemeye girmez. | — |
| **Kullanılan sürüm** | Hostingdeki PHP güncel olmalı. | Panelden PHP 8.3+ seçin. |
| **Hosting paneli ele geçirilirse** | Saldırgan şifreli dosyayı alabilir; okuyamaz ama zayıf parolayı çevrimdışı deneyebilir. Sunucu dosyasını değiştirebilir (uygulama yine de şifreyi cihazda çözer, parola sunucuya gitmez). | Panel parolası güçlü olsun, iki adımlı doğrulamayı açın. |
| **Web uygulamasının kodu sunucudan gelir** | Android'de güncellemeler imzalıdır; iPhone'da ise Safari uygulamayı her açılışta sunucudan alır. Hosting ele geçirilirse saldırgan sayfayı değiştirip girilen parolayı çalmaya çalışabilir. (Apple, mağaza dışında imzalı uygulama kurmaya izin vermez.) | Bunun için: hosting paneline **2FA**, web klasörü için ayrı ve kısıtlı FTP hesabı, sıkı CSP (çalınan bilgi başka adrese gönderilemez), **günlük bütünlük denetimi** (değişiklikte e-posta), hesapta **iki adımlı doğrulama** (parola çalınsa da giriş olmaz). E-posta gelirse uygulamayı açmadan önce panel parolasını değiştirip dosyaları Releases'teki paketle yeniden yükleyin. |
| **iPhone verisi** | Safari, ana ekrana eklenmemiş sitelerin verisini uzun süre kullanılmazsa silebilir. | Uygulamayı daima ana ekran simgesinden açın; hesapla eşitleme açıkken veriler sunucudaki şifreli kopyadan geri gelir. |
| **Herkese açık kod** | GitHub deposu açıkken kod herkesçe okunabilir. Güvenlik koda değil anahtarlara dayandığı için veriler tehlikeye girmez; depoda kişisel veri yok. | İsterseniz depo gizli yapılabilir (güncellemeler o zaman sunucunuzdan dağıtılır). |
