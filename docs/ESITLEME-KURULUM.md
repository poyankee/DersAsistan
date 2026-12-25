# Hesap sunucusu kurulumu (telefon ↔ tablet)

Bu kılavuz, Ders Asistanı'nı telefon ve tablette **aynı verilerle**, kullanıcı adı ve parolayla kullanmak için
kendi hostinginize sunucu dosyasını kurmayı anlatır. Kurulum bir kez yapılır, yaklaşık 15 dakika sürer.

> **Uçtan uca şifreleme:** Öğrenci adları, ödemeler, notlar… her şey telefonda/tablette şifrelenip öyle gönderilir.
> Verileri açan anahtar cihazda üretilir; sunucuya yalnızca **parolanızla ve kurtarma anahtarınızla kilitlenmiş**
> hâli gider. Parolanız da kurtarma anahtarınız da sunucuya hiç gitmez. Hosting firması, sunucuya sızan biri, hatta
> sunucu dosyalarını açan siz bile yalnızca anlamsız şifreli veri görürsünüz.

---

## 1. Hosting ve alan adı

En küçük **Linux paylaşımlı hosting** paketi yeterlidir. Paket alırken şunlara bakın:

| Gerekli | Neden |
|---|---|
| **PHP 8.3 ya da daha yeni** | Eski PHP sürümlerinde kapatılmamış açıklar var; uygulama eski sürümde uyarır |
| **PDO SQLite** eklentisi | Veriler tek bir dosyada tutulur; ayrıca veritabanı kurmanız gerekmez |
| **Ücretsiz SSL (Let's Encrypt)** | Bağlantı şifreli olsun diye (çoğu pakette tek tıkla açılır) |

## 2. Alt alan adı ve SSL

1. Hosting panelinde **Subdomain / Alt alan adı** bölümünden `api.alanadiniz.com` gibi bir alt alan adı oluşturun.
   (Ana adres kişisel siteniz için boş kalır.)
2. **SSL / Let's Encrypt** bölümünden hem alan adınız hem de alt alan adı için ücretsiz sertifikayı açın.
3. **PHP Ayarları / Select PHP Version** bölümünden **PHP 8.3** (ya da daha yenisini) seçin, eklentilerde
   `pdo_sqlite`'ın işaretli olduğuna bakın.

## 3. Sunucu dosyalarını yükleyin

1. **`ders-sunucu.zip`** dosyasını indirin (son sürüm sayfasından).
2. Dosya Yöneticisi'nde alt alan adının klasörünü açın (ör. `public_html/api` ya da `domains/…/api`), zip'i yükleyip
   **Çıkart / Extract** deyin. Klasörde şunlar olmalı: `api.php`, `index.html`, `.htaccess`, `.user.ini`,
   `ayarlar.ornek.php` (nokta ile başlayanları görmek için "gizli dosyaları göster"i açın).
3. Tarayıcıda **`https://api.alanadiniz.com/`** adresini açın. **"Sunucu çalışıyor ✓ · hesap henüz kurulmadı"** yazmalı.
4. Sunucu verileri için kendiliğinden **web'e kapalı** bir klasör seçer: mümkünse hosting ev klasörünüzde
   **`ders-asistani-veri`** (web kökünün dışında), olmazsa sunucu klasöründeki `veri`. O klasördeki
   **`KURULUM-KODU.txt`** dosyasını açıp 12 karakterlik **kurulum kodunu** not edin. Bu kodu yalnızca hosting
   panelinize girebilen kişi görebilir; böylece sunucuyu sizden önce bulan biri hesabı açamaz.

### MySQL veritabanı (önerilen)

Ayar yapılmazsa veriler veri klasöründeki bir SQLite dosyasında durur. Hosting panelindeki MySQL'i kullanmak için:

1. Panelde **MySQL Veritabanları**: yeni veritabanı (ör. `ders`) ve yeni kullanıcı oluşturun, kullanıcıya bu
   veritabanında **tüm yetkileri** verin. Panelin gösterdiği **tam adları** not edin (çoğu hostingde başında hesap adı olur).
2. Dosya Yöneticisi'nde `ayarlar.ornek.php`'yi kopyalayıp adını **`ayarlar.php`** yapın, düzenleyip
   `VERITABANI_ADI`, `KULLANICI_ADI`, `PAROLA` yerine kendi bilgilerinizi yazın, kaydedin.
3. `https://api.alanadiniz.com/` adresini yenileyin: **"veritabanı: MySQL ✓"** yazmalı. Tablolar kendiliğinden oluşur.

Veritabanında yalnızca şifreli kayıtlar durur; phpMyAdmin'de tabloları görürsünüz ama içerik okunamaz.
`ayarlar.php` web'den okunamaz; parolayı kimseyle paylaşmayın.

## 4. Hesabınızı oluşturun (ilk cihaz)

1. Uygulamada **Ayarlar → Hesap ve eşitleme → Hesap oluştur**.
2. Kullanıcı adı, **güçlü bir parola** (en az 10 karakter; en iyisi birkaç kelimelik bir cümle) ve kurulum kodu
   → **Hesap oluştur**.
3. Ekrana **kurtarma anahtarı** gelir (`ABCD-EFGH-…`, 24 karakter). **Kağıda yazın** ve güvenli bir yerde saklayın.
   Parolanızı unutursanız verilerinize yalnızca bu anahtarla ulaşabilirsiniz; bir daha gösterilmez.
4. Telefondaki veriler şifrelenip gönderilir. "Eşitlendi · az önce" yazınca tamamdır. İlk hesap **sunucu sahibi**
   hesabıdır.

## 5. Tabletten giriş yapın

1. Tablette **Ayarlar → Hesap ve eşitleme → Giriş yap**: aynı kullanıcı adı ve parola.
2. Tablette de veri varsa sorulur: **Sunucudakini kullan (önerilen)** ya da **Birleştir**.

Bundan sonra bir cihazda yaptığınız değişiklik birkaç saniye içinde ötekine geçer. İnternet yokken de kullanabilirsiniz;
bağlantı gelince eşitlenir.

## Güncellemeleri kendi sunucunuzdan dağıtmak

Böylece uygulama güncellemeleri GitHub yerine sizin sunucunuzdan gelir ve GitHub deposunu gizli yapabilirsiniz.
Güncellemeler dijital olarak imzalı olduğundan, FTP hesabı ya da hosting ele geçirilse bile sahte güncelleme kurulamaz.

1. **Sunucu dosyalarını yenileyin:** son `ders-sunucu.zip`'i `api` klasörüne yeniden çıkartın (üzerine yazın; veriler silinmez).
2. **Klasör:** Dosya Yöneticisi'nde `api` klasörünün içinde **`guncelleme`** adında bir klasör oluşturun.
3. **FTP hesabı:** Panelde **FTP Hesapları** bölümünden yeni bir hesap açın. Klasör olarak yalnızca
   `api/guncelleme` klasörünü seçin (hesap başka hiçbir yeri görmesin). Güçlü, rastgele bir parola verin.
   Panelin gösterdiği **FTP sunucu adını** (ör. `ftp.poyrazdogan.com`) not edin.
4. **GitHub'a gizli değer olarak ekleyin** (sohbete yazmayın): GitHub'da depo → **Settings → Secrets and variables →
   Actions → New repository secret**. Üç değer ekleyin:
   - `FTP_HOST`: FTP sunucu adı
   - `FTP_USER`: FTP kullanıcı adı (panel `kullanici@poyrazdogan.com` gibi tam adı gösterir)
   - `FTP_PASSWORD`: FTP parolası
5. Bir sonraki derlemede güncelleme dosyaları `https://api.poyrazdogan.com/guncelleme/` adresine yüklenir.
   APK'nın kalıcı indirme adresi: `https://api.poyrazdogan.com/guncelleme/DersAsistani.apk`.
6. Uygulamada güncellemelerin geldiği görülünce GitHub'da depo → **Settings → General → Danger Zone →
   Change visibility → Private**.

## Kişiye özel sunucu

Sunucuda yalnızca **bir hesap** açılabilir (sizin hesabınız). Hesap açıldıktan sonra "Hesap oluştur" seçeneği uygulamadan
kalkar ve sunucu yeni hesap isteklerini reddeder. Telefon ve tablet aynı hesapla giriş yapar.

## Parola ve kurtarma anahtarı

- **Parolayı değiştir:** Ayarlar → Hesap ve eşitleme → Parolayı değiştir. Veriler yeniden şifrelenmez; diğer
  cihazlarda yeni parolayla tekrar giriş yapılır.
- **Parolamı unuttum:** Giriş ekranında **Parolamı unuttum** → kullanıcı adı, kurtarma anahtarı ve yeni parola.
  Tüm cihazların oturumu kapanır, yeni parolayla girersiniz.
- **Kurtarma anahtarını kaybettim / başkası gördü:** Ayarlar → Hesap ve eşitleme → **Yeni kurtarma anahtarı**.
  Eskisi hemen geçersiz olur.
- Hem parola hem kurtarma anahtarı kaybolursa sunucudaki kopya **hiç kimse tarafından** açılamaz (uçtan uca
  şifrelemenin doğası). Cihazlardaki veriler yine durur; yeni bir hesap açıp oradan tekrar gönderebilirsiniz.

## Nasıl çalışır?

- Veriler kayıt kayıt eşitlenir; yalnızca değişenler gönderilir (az internet kullanır).
- Aynı kaydı iki cihazda aynı anda değiştirirseniz **son yapılan değişiklik** geçerli olur.
- Silinen kayıtlar öteki cihazdan da silinir (30 gün çöp kutusunda kalır).
- Cihaza özel ayarlar eşitlenmez: uygulama kilidi (PIN), yazı boyutu, güncelleme ayarı.
- Görevlere eklenen **dosya ve fotoğraflar şimdilik eşitlenmez**; eklendikleri cihazda kalır.

## Güvenlik önerileri

Ayrıntılı inceleme ve test sonuçları: [GUVENLIK.md](GUVENLIK.md).

- **Hosting panelinin parolasını güçlü tutun ve panelde iki adımlı doğrulama varsa açın.**
- **PHP'yi güncel tutun:** Panelde yılda bir PHP sürümüne bakın; uygulama eski sürümde uyarı gösterir.
- **Telefon kaybolursa / çalınırsa:** Öteki cihazda Bağlı cihazlar → kaybolan cihazın yanındaki **Kaldır**, ardından
  **Parolayı değiştir**.
- **GitHub hesabınızda iki adımlı doğrulamayı açın** (güncellemeler oradan geldiği için).
- 15 dakikada bir IP'den 10, bir hesaba 20 hatalı denemeden sonra sunucu girişleri geçici olarak durdurur.
- Uygulamadaki **Ayarlar → Yedek al** yedekleri yine çalışır; ara sıra bir yedeği kendinize göndermeniz iyi olur.

## Sorun giderme

| Belirti | Çözüm |
|---|---|
| "Sunucuya ulaşılamadı" | Tarayıcıda `https://api.alanadiniz.com/` açılıyor mu bakın. |
| "Bu adreste Ders Asistanı sunucusu bulunamadı" | `api.php` doğrudan alt alan adının klasöründe olmalı. |
| "Sunucudaki dosyalar eski" | Yeni `ders-sunucu.zip`'i aynı klasöre çıkartın (veriler silinmez). |
| "Hostingde PDO SQLite eklentisi yok" | **Select PHP Version → Extensions** bölümünden `pdo_sqlite`'ı açın. |
| Sayfa "500 Internal Server Error" veriyor | Hosting `.htaccess` içindeki PHP ayarlarına izin vermiyor olabilir: `.htaccess`'te `<IfModule mod_php.c>` ve `<IfModule lsapi_module>` bloklarını silin (aynı ayarlar `.user.ini`'de de var). |
| "Oturum açılmamış" / "Oturum geçersiz" | `.htaccess` dosyasının yüklendiğinden emin olun, sonra çıkış yapıp yeniden girin. Parola başka cihazda değiştirildiyse yeni parolayla girin. |
| "Kurulum kodu yanlış" | Veri klasöründeki `KURULUM-KODU.txt` dosyasındaki 12 karakterlik kodu girin. |
| "Bu sunucu kişiye özeldir; yeni hesap açılamaz" | Sunucuda hesabınız zaten var: **Giriş yap**'ı kullanın. |
| `api.poyrazdogan.com` açılınca uygulama ya da "Yanlış klasöre yüklenmiş" görünüyor | iPhone paketi (ders-web.zip) api klasörüne açılmış. api klasörüne `ders-sunucu.zip`'i yükleyip çıkartın (üzerine yazılsın). |
| "Çok fazla hatalı deneme" | Güvenlik için 15 dakika bekleyin. |

---

## Güncellemeler (APK kurmadan)

v0.11 ve sonrasında uygulama yenilikleri **kendisi indirir**:

- Çoğu güncelleme yalnızca arayüzü değiştirir: arka planda indirilir, doğrulanır, ekranın altında
  **"Yeni sürüm hazır · Yeniden başlat"** çıkar. Dokunmasanız da bir sonraki açılışta yeni sürüm açılır.
- Nadiren Android tarafı da değişir; o zaman **"Kur"** düğmesi çıkar: APK uygulamanın içinde indirilir ve
  Android'in kurulum ekranı açılır, **"Yükle"**ye dokunmanız yeterli (Play Store dışındaki uygulamalarda
  Android bu tek onayı her zaman ister). İlk seferde "Bu kaynaktan yüklemeye izin ver" ayarını açmanız istenir.
- Yeni bir arayüz güncellemesi açılamazsa uygulama üç denemeden sonra kendiliğinden önceki sürüme döner.
- Ayarlar → Güncellemeler'den otomatik indirmeyi kapatabilir ya da "Şimdi denetle" diyebilirsiniz.
