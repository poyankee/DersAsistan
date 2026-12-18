# iPhone / iPad'e kurulum

Apple, App Store dışından uygulama (APK benzeri) kurmaya izin vermez. Bu yüzden Ders Asistanı iPhone'da
**web uygulaması** olarak çalışır: Safari'den bir kez açıp ana ekrana eklersiniz, sonra normal bir uygulama gibi
tam ekran açılır, internet yokken de çalışır. Veriler telefonda durur; sunucuya yalnızca şifreli kopya gider.

## 1. Alt alan adını oluşturun (bir kez)

1. Hosting panelinde (cPanel) **Alt Alan Adları (Subdomains)** → `app` yazın → alan adı `poyrazdogan.com`.
   Klasör olarak önerileni bırakın (ör. `public_html/app` ya da `app.poyrazdogan.com`).
2. **SSL/TLS Durumu** (AutoSSL / Let's Encrypt) sayfasında `app.poyrazdogan.com` için sertifika verildiğini görün.
   Birkaç dakika sürebilir. `https://app.poyrazdogan.com` adresi kilit simgesiyle açılmalı.
3. Panelde **İki adımlı doğrulamayı** açın (Güvenlik → Two-Factor Authentication). Bu en önemli adımdır.

## 2. Dosyaları yükleyin

**Elle:** GitHub → Releases → en yeni sürümden `ders-web.zip` dosyasını indirin. Panelin **Dosya Yöneticisi**'nde
`app` klasörüne girin, zip'i yükleyin, **Extract (Çıkart)** deyin, sonra zip dosyasını silin.
Gizli dosyaları göster ayarını açarsanız `.htaccess` dosyasını da görürsünüz; silmeyin, güvenlik ayarları onun içinde.

**Otomatik (önerilir):** Panelde **FTP Hesapları** → yeni hesap, **Dizin** olarak yalnızca `app` klasörünü seçin.
Sonra GitHub → depo → Settings → Secrets and variables → Actions → **New repository secret** ile şunları ekleyin:

| Ad | Değer |
|---|---|
| `FTP_HOST` | ftp.poyrazdogan.com (zaten eklediyseniz gerek yok) |
| `APP_FTP_USER` | yeni FTP hesabının tam adı (ör. `app@poyrazdogan.com`) |
| `APP_FTP_PASSWORD` | bu hesabın parolası |

Parolayı kimseyle (bu sohbet dahil) paylaşmayın; yalnızca GitHub'a girin. Bundan sonra her sürüm kendiliğinden yüklenir.

## 3. Sunucuyu güncelleyin

Releases'teki yeni `ders-sunucu.zip`'i `api` klasörüne yeniden yükleyip çıkartın (iki adımlı doğrulama ve iPhone
uygulamasına izin bu sürümde geldi). Verileriniz silinmez; veritabanı kendiliğinden güncellenir.

## 4. iPhone'a kurun

1. iPhone'da **Safari** ile `https://app.poyrazdogan.com` adresini açın (Chrome değil, Safari).
2. Alttaki **Paylaş** düğmesi (kare ve yukarı ok) → **Ana Ekrana Ekle** → **Ekle**.
3. Uygulamayı **bundan sonra hep ana ekrandaki simgeden** açın.
4. İlk açılışta **Hesabımla giriş yap** → kullanıcı adı ve parola. Verileriniz gelir.

## 5. İki adımlı doğrulamayı açın

Ayarlar → Hesap ve eşitleme → **İki adımlı doğrulama → Aç**. Parolanızı girin, **Doğrulama uygulamasına ekle**'ye
dokunun. iPhone **Parolalar** uygulaması kodu kendisi saklar ve girişte klavyenin üstünde önerir. Gösterilen 6 haneli
kodu yazıp **Etkinleştir** deyin.

Telefonunuz kaybolursa: başka bir cihazda **Parolamı unuttum** → kurtarma anahtarı. Bu, iki adımlı doğrulamayı da kapatır.

## Güncellemeler

Yeni sürüm sunucuya yüklenince uygulama bir sonraki açılışta kendiliğinden yenilenir.

## Bütünlük denetimi e-postası gelirse

GitHub'dan "Canlı site bütünlük denetimi failed" e-postası gelirse sunucudaki dosyalar değiştirilmiş olabilir:

1. Uygulamayı **açmayın**, parola girmeyin.
2. Hosting panel parolasını ve FTP parolalarını değiştirin.
3. `app` klasöründekileri silip Releases'teki `ders-web.zip` ile yeniden yükleyin.
4. GitHub → Actions → "Canlı site bütünlük denetimi" → **Run workflow**; yeşil olunca uygulamayı kullanabilirsiniz.
