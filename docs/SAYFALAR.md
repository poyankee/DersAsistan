# Ders Asistanı — Sayfalar ve özellikler

Bu belge, uygulamanın **her sayfasında neler olduğunu** ayrıntılı anlatır. Yeni bir arayüz tasarımı hazırlarken
kaynak olarak kullanılması için yazıldı. Tasarım değişse de **buradaki hiçbir özellik kaybolmamalıdır**.

---

## 1. Genel bilgi

**Ne işe yarar:** Bir öğretmenin ajandası. Okulda (kurumda) girdiği dersleri, özel ders öğrencilerini, ders
defterini (hangi derste ne işlendi), görevlerini, sınavlarını, özel ders ödemelerini ve kişisel gelir–giderini tek
yerde toplar.

**Kullanıcı:** Tek kişi (öğretmenin kendisi). Uygulama kişiye özeldir.

**Cihazlar (aynı anda, aynı hesapla):**
- **Android tablet** — yatay, geniş ekran. Solda dar dikey menü, içerik geniş; bazı sayfalarda sağda yan panel.
- **iPhone** — dikey, dar ekran. Altta 5 düğmeli sekme çubuğu (4 sayfa + "Menü"), sağ altta yuvarlak **+** düğmesi.
- Veriler iki cihaz arasında uçtan uca şifreli olarak kendiliğinden eşitlenir.

**Dil:** Tamamen Türkçe. Tarihler "16 Kasım 2026, Pazartesi", para "1.250 ₺" biçiminde.

**Görünüm seçenekleri (Ayarlar'da):**
- Temalar: **Sade** (varsayılan; açık gri zemin, beyaz kartlar, tek mavi vurgu rengi) ya da manzaralı temalar
  (Gün batımı, Sonbahar, Orman, Kış, Çayır, Lavanta, Gece, Mevsime göre).
- Açık / koyu / telefona göre.
- Yazı boyutu: Küçük, Normal, Büyük, Çok büyük.

**Her yerde olanlar:**
- **Arama** (büyüteç): öğrenci, sınıf, konu, ödev, görev arar. Örnek: "üslü" yazınca o konuyu kiminle ne zaman işlediğiniz çıkar.
- **+ (Yeni ekle)**: Etkinlik / ders, Görev, Sınav / teslim, Ödeme al.
- **Geri al**: Kayıttan sonra altta beliren bildirimde "Geri al"; klavyede Ctrl+Z.
- **Eşitleme rozeti**: "Güncel", "Eşitleniyor…", "Çevrimdışı · değişiklikler bekliyor", "Yeniden giriş gerekli".
- **Bildirim zili** (ana sayfada): ödeme bekleyen dersler, son günü geçen ödemeler, tarihi geçen görevler.
- **Uygulama kilidi** (isteğe bağlı): açılışta 4 haneli PIN.
- **Çöp kutusu**: Silinenler 30 gün saklanır.

**Menü (sıra Ayarlar'dan değiştirilebilir, sayfalar gizlenebilir):**
1. Bugün
2. Takvim
3. Görevler (alt sekme: **Kişisel**)
4. Öğrenciler (alt sekme: **Kurum sınıfları**)
5. Ders Defteri (bekleyen kayıt sayısı rozetle gösterilir)
6. Ödemeler
7. Raporlar
8. Ayarlar (her zaman en altta)

---

## 2. Temel kavramlar (veri)

| Kavram | Açıklama |
|---|---|
| **Etkinlik** | Takvimdeki her kayıt. Türleri: **Kurum dersi** (alt tür: Ders, Etüt, Deneme sınavı), **Özel ders**, **Kişisel**. Başlangıç–bitiş saati, tekrar (haftalık, birden çok gün), durum (planlı / yapıldı / iptal / ertelendi), konu, ödev, "nereye kadar" (kitap sayfası). |
| **Kurum sınıfı** | Okuldaki sınıf (ör. 8-H). Kod, görünen ad, renk, sınıf notları. Excel programından otomatik gelir ya da elle eklenir. |
| **Öğrenci** | Özel ders öğrencisi. Ad, sınıf / hazırlandığı sınav, ders ücreti, ödeme düzeni, telefon, veli adı ve telefonu, ders başı masraf, aktif / pasif, özel alanlar (ör. okul, doğum günü). |
| **Ödeme** | Öğrenciden alınan para: tarih, tutar, yöntem (nakit, havale/EFT…), not. |
| **Görev** | Yapılacak iş: başlık, son tarih, kategori, önemli (yıldız), not, alt adımlar, ekler (fotoğraf / dosya), tamamlandı. |
| **Sınav / teslim** | Tür (1. Yazılı, 2. Yazılı, Deneme sınavı, Ödev teslimi…), tarih, saat, ilgili sınıf / öğrenci, konular. Ana sayfada geri sayımda görünebilir. |
| **Not (memo)** | Kısa not ("8-H için örnek sorular hazırlanacak"). |
| **Ödeme kalemi** | Öğretmenin kendi ödemeleri (kredi kartı, kira, fatura): son ödeme günü, sıklık (her ay, 2 ayda bir, yılda bir, seçili aylar), bitiş ayı. |
| **Gelir kalemi** | Maaş, kurum ek ders ücreti, etüt ücreti, tek seferlik gelir. |
| **Kitap** | Öğrencinin kullandığı kitap (ad, yayınevi, durum: devam / sırada / bitti). |

---

## 3. Sayfalar

### 3.1 Bugün (ana sayfa)

**Üst kısım**
- Selamlama: saate göre "Günaydın / İyi günler / İyi akşamlar / İyi geceler, Ayşe". Altında küçük bir durum cümlesi
  ("Bugün 1 dersin kaldı.", "Bugünkü programın bitti. 🎉").
- Sağ üst: eşitleme rozeti, **Ara**, **Bildirimler** (sayı rozeti), **avatar** (adın baş harfi; dokununca ad değişir),
  telefonda **Ayarlar**.
- **Özet çipleri** (dokunulabilir): "1/2 ders", "1 kayıt bekliyor", "2 görev", "3 ödeme bekleniyor".
- Günün sözü (ör. "Az ama her gün.").

**Gün seçici**
- Seçili günün tarihi ve **haftanın günleri şeridi** (Pzt–Paz). Ders olan günlerin altında nokta var. Oklar bir gün
  ileri / geri götürür, "Bugüne dön" düğmesi var.

**Kartlar** (sırası ve görünürlüğü "Ana sayfayı düzenle" ile değiştirilir):
1. **Bugünün Dersleri** — seçili günün dersleri saat sırasıyla. Her satırda: renk çizgisi, tür simgesi, ad (8-H / Özel: Gül),
   saat, işlenen konu. Biten derste ✓ (konu yazıldı) ya da ✍️ (konu yazılmadı) işareti, süren derste "Şimdi" etiketi
   ve ilerleme çubuğu. "x/y tamam" rozeti, "Tam programı gör" bağlantısı. Dokununca ders kartı açılır.
2. **Sıradaki Ders** (vurgulu, koyu kart) — sıradaki ya da süren ders: ad, gün ve saat, "3 saat sonra" / "Şimdi"; aynı
   öğrenci / sınıfla **geçen ders ne işlendi, ödev ne verildi**; "Dersi aç" düğmesi.
3. **Ders Defteri (kayıt bekleyenler)** — son 7 günde bitmiş ama konusu yazılmamış dersler. Her birinin altında
   "Ne işlendi?" kutusu (Enter ile kaydedilir) ve "Konusuz yapıldı say" düğmesi.
4. **Hatırlatmalar** — "3 dersin ödemesi bekleniyor", "Kira: son gün bugün", "2 görevin tarihi geçti".
5. **Boş Saatler** — çalışma saatleri içinde en az 45 dk'lık boşluklar (ör. "13:00–15:00"). Dokununca o saate ders eklenir.
   "Başka gün" ile başka gün aranır.
6. **Geri Sayım** — yaklaşan sınav / teslim / etkinlik: büyük daire içinde kalan gün, tür etiketi, ad, tarih. "+" ile ekleme.
7. **Hızlı İşlemler** — Yeni Ders, Yeni Görev, Sınav Ekle, Not Ekle, Boş Saat Bul, Rapor Al.
8. **Görevlerim** — "Bugün için görev ekle…" kutusu, açık görevler (daire işaretle tamamlanır), "x açık görev".
9. **Notlarım** — kısa notlar; ekle / düzenle.
10. **Yaklaşanlar** — önümüzdeki günlerdeki sınavlar, ödemeler, görevler.
11. **Bu Hafta** — haftanın ders yoğunluğu.
12. **Mini ay takvimi** — güne dokununca ana sayfa o güne geçer.

En altta: "Ana sayfayı düzenle".

### 3.2 Takvim

**Üst çubuk**
- Önceki / Sonraki, tarih aralığı ("16 Kas – 22 Kas 2026"), **Bugün**.
- Görünüm: **Gün / 3 Gün / Hafta / Ay**.
- **Diğer seçenekler (⋯):** Kurum programını yükle (Excel), Google Takvim'den içe aktar, Boş saat bul, Takvimi PDF
  olarak al / yazdır, Göster (kurum dersleri / özel dersler / kişisel etkinlikler), saat yüksekliği (Küçült / Büyüt;
  Ctrl + fare tekerleği).
- Sağ paneli göster / gizle (odak modu).

**Zaman ızgarası (Gün / 3 Gün / Hafta)**
- Solda saatler, üstte gün başlıkları (bugün vurgulu).
- **Kırmızı "şu an" çizgisi**.
- Etkinlik blokları: türün rengi, simge, ad, saat; iptal edilenler soluk ve yer kaplamaz.
- **Sürükle-bırak** ile taşıma (kenarda bekletince önceki / sonraki haftaya geçer); boş alana dokununca o saate yeni etkinlik.
- Tatil günleri işaretli; tüm gün etkinlikleri günün başında.

**Ay görünümü:** Her günde etkinlik sayısı / kısa liste, sınav ve ödeme işaretleri ("son gün", "ödendi"); güne dokununca o günün listesi, "Güne git".

**Sağ panel (tablette)**
- Seçili günün tarihi ve günün sözü.
- **Bugünkü Dersler** (yapıldı / bekliyor işaretli).
- **Bu Hafta** (etkinlik sayısı) ve **Görevler** (bekleyen sayısı) kutucukları.
- **Haftalık Yoğunluk** çubuk grafiği (Pzt–Paz).
- **Hızlı İşlemler:** Etkinlik Ekle, Görev Ekle, Sınav Ekle, Not Al.

**Etkinliğe dokununca (küçük kart):** ad, saat, durum, son işlenen konu; **Düzenle**, **İptal / katılmadım** (neden sorulur: hasta, tatil, veli iptal etti…), **Telafi planla** (boş saat seçilir), **Öğrenci / Sınıf dosyası**, **Geri aç**.

**Etkinlik formu:** tür (Kurum dersi → Ders / Etüt / Deneme sınavı + sınıf; Özel ders → öğrenci; Kişisel → başlık ve kategori), tarih, başlangıç / bitiş (zil saatlerinden "3. saat" seçilebilir), **Her hafta tekrarla** (birden çok gün, son tarih), tatilleri atla, ana sayfada geri sayımda göster, sil (yalnız bunu / sonrakileri de).

**Takvimi yazdır / PDF:** haftalık ya da aylık program, önceki / sonraki.

### 3.3 Görevler (Microsoft To Do / Anımsatıcılar benzeri)

- Üstte alt sekmeler: **Görevler | Kişisel**.
- Süzgeç: **Açık | Bugün | Tamamlanan** (sayılarıyla).
- **Kategori çipleri:** Tümü, Yüksek lisans, Kişisel, Kategorisiz, **+ Kategori** (sayılarla, renk noktalı).
- **Sıralama:** En yeni üstte, En eski üstte, Son tarihe göre.
- **Ekleme kutusu:** "Yeni görev yazın ve Enter'a basın…"; tarih seçenekleri **Tarihsiz / Bugün / Yarın / Tarih seç**; **Ekle**.
- **Liste:** gruplar (ör. "Gecikti", "Bugün", "Daha sonra"); her satırda tamamlama dairesi, başlık, son tarih, kategori, **yıldız (önemli)**, adım sayısı, ek simgesi.
- **Göreve dokununca:** başlık, son tarih, kategori / ilgili (kişisel, kurum sınıfı, özel ders öğrencisi), not, **alt adımlar** (Enter ile eklenir, tek tek işaretlenir), **ekler** (fotoğraf, dosya; paylaş / aç), tamamlandı, sil.
- "Tamamlananları temizle".

### 3.4 Kişisel (Görevler'in alt sekmesi)

Öğretmenin kendi işleri (ör. yüksek lisans, spor, kurs):
- **Kategoriler** (Kategori ekle). Takvimde "Kişisel" türündeki etkinlikler kategorisine göre burada toplanır.
- Her kategori için: haftalık dersler / etkinlikler, **devamsızlık** ("katılmadığınız / toplam geçmiş ders", ör. 2/14),
  **Teslim / görev** ve **Sınav** listeleri (kalan gün), ekleme düğmeleri.

### 3.5 Öğrenciler (özel ders)

- Üstte alt sekmeler: **Özel ders öğrencileri | Kurum sınıfları**.
- Başlık + **Ücret güncelle** (toplu: geçerlilik tarihi, yüzde artış ya da tutar ekle; öğrenci başına şu anki → yeni ücret) + **Öğrenci ekle**.
- **Ara**, sıralama **A–Z / Borç / Son ders**, **Pasifler** onay kutusu.
- **Sınıf çipleri:** Tümü, 8. sınıf, KPSS, Sınıfı yok… (sayılarla).
- **"Ödeme bekliyor" şeridi:** "3 dersin ödemesi bekleniyor — Gör ve işaretle →".
- **Liste:** avatar (baş harf, renkli), ad, sınıf etiketi, "Sıradaki: 18 Kas Çar 17:00", bakiye ("borç yok" ya da "1.200 ₺").
- Tablette liste solda, seçilen öğrencinin dosyası sağda (iki sütun).

**Öğrenci formu:** ad soyad, sınıf / hazırlandığı sınav (Sınıf, Okul, Hazırlık ve diğer, Diğer…), ders ücreti,
**Ne zaman öder?** (her ders, aylık, peşin paket…), ders başı masraf, öğrenci telefonu, veli adı, veli telefonu, aktif, özel alanlar.

### 3.6 Öğrenci dosyası (profil)

**Üst kısım:** geri, büyük avatar, ad, sınıf etiketi, "Sıradaki ders: Bugün 15:00", **Öğrenci görünümü** (öğrenciye
gösterilebilir sade ekran: ücret / borç gizli).

**Sekmeler:**
1. **Dersler**
   - Ders kaydı yazma: tarih, "15:00–16:00 dersine yazılacak", **Ne yaptık?**, **Ödev**, **Nereye kadar?** (kitap ve sayfa), Ders yapılmadı (iptal), Kaydet.
   - Son derslerimiz listesi: tarih, saat, konu, ödev.
   - **Ders dökümü al** (PDF / yazdır / paylaş, dönem seçimi: bu ay, geçen ay, tümü, tarih seç).
   - **Ders düzeni:** haftalık planlı dersler (gün / saat). **Değiştir** (şu tarihten itibaren yeni gün / saat), **Sonlandır**, **Yeni haftalık düzen** (gün, başlangıç / bitiş, ilk hafta, bitiş tarihi, tatilleri atla), tek seferlik dersler.
2. **Notlar** — kendinize özel notlar (veli görüşmesi, dikkat edilecekler); ders kayıtlarında görünmez.
3. **Ödeme işlemleri**
   - Bakiye ve gecikme uyarısı, **Ödeme al** (tarih, tutar, yöntem, not), **Ne zaman ödeyecek?** (belli değil / tarih belli).
   - Hesap dökümü: ödenmemiş dersler, ödemeler listesi (düzenle / sil).
   - **Hesap dökümü al** (PDF / paylaş).
4. **Bilgiler**
   - Telefon, veli, özel alanlar, **Bilgileri düzenle**.
   - **Veliye ders özeti** (paylaşılabilir metin).
   - **Kitaplar:** kitap ekle (ad, yayınevi), durum (devam ediyor / sırada / bitti), kitapla ilgili ders kayıtları.

### 3.7 Kurum sınıfları (Öğrenciler'in alt sekmesi)

- **Sınıf ekle** (kod / kısa ad, görünen ad). Excel programı yüklenince sınıflar kendiliğinden gelir.
- Sınıf listesi: ad, sıradaki ders, son işlenen konu ("Henüz konu yazılmadı").
- **Sınıf dosyası:** geri; işlenen konular (ders kayıtları); **sınıf notları** ("Ali ve Ayşe ödevleri getirmiyor");
  sınavlar ("Yaklaşan: 1. Yazılı · 3 gün"); **Sınav ekle**, **Görev ekle**, **Ders dökümü al**.

### 3.8 Ders Defteri

- Süzgeç: **Bekleyenler | Yazılanlar**; dönem: **Bugün / Dün / Tümü**; kişi: **Tüm öğrenci ve sınıflar** ya da tek öğrenci / sınıf; **Özel dersler** süzgeci.
- **Bekleyenler:** konusu yazılmamış biten dersler. Her satırda ad, tarih–saat ve satır içinde **"Ne işlendi?"** kutusu,
  **Kaydet**, **Gerek yok (listeden kaldır)**, **Bu sınıf / öğrenci için hiç sorma** (zil). "Hepsini yapıldı say".
- **Yazılanlar:** konu / ödev araması ("Konu ya da ödevde ara…"), son yazılanlar listesi (ad, tarih, konu, ödev).
- **Konu sorulmayanlar** listesi ve "Hepsini yeniden sor".

### 3.9 Ödemeler

Üst sekmeler: **Ödemelerim | Gelirlerim | Alacaklar**. Her birinde ay seçici (‹ Kasım 2026 ›) ve
görünüm: **Aylık | Toplu görünüm**.

**Ödemelerim (öğretmenin kendi giderleri)**
- **Ödeme kalemi** ekle: ad (ör. İş Bankası kredi kartı), tutar (sabit ya da her seferinde değişiyor), son ödeme günü (ayın kaçı),
  sıklık (her ay, 2 ayda bir, yılda bir, seçili aylar), başlangıç ayı, bitiş ayı, kategori, not.
- Bu ayın listesi: ad, son gün, tutar, durum (**ödendi / kısmen ödendi / ödeme gecikti / son gün bugün**); "Ödendi olarak işaretle",
  ödeme tarihi ve tutarı, ödemeyi kaydet; bir aya birden fazla ödeme.
- Hazır öneri çipleri: + Kredi kartı, + Kira, + Elektrik, + Doğalgaz (2 ayda bir), + İnternet.
- **Toplu görünüm:** aylara göre çıkan, aylık ortalama, en yüksek kalem, **kategoriye göre dağılım** grafiği; kalemi **Sonlandır**.

**Gelirlerim**
- Gelir kalemi: maaş, kurum ek ders ücreti (ör. ayın 5'i ve 15'i), etüt ücreti, tek seferlik ek ödeme; beklenen gün.
- Durum: **alındı / kısmen alındı**; "Alındı olarak işaretle", alınan tutar ve gün.
- **Bu ay toplam gelir**, son 12 ay özel ders, son 12 ay tahsil edilen; özel ders / kurum (tahmini) / tahsil edilen; aylık gelir grafiği; öğrenci bazında gelir.

**Alacaklar**
- Özel ders öğrencilerinden alınacaklar: öğrenci, ücret, bu ay ödenen, kalan; gecikmiş olan; peşin alınan (karşılığında ders yapılacak).
- **Ödemesi beklenen dersler** penceresi: her ders için **Alındı**, **Sonra** (yarın tekrar hatırlat), öğrenci dosyasını aç.

### 3.10 Raporlar

Üst sekmeler: **Dersler | Gelir – gider | Maliyet** (+ İptaller). Ay / yıl seçici, **Excel (CSV)** dışa aktarma.

- **Dersler**
  - Özet kutucuklar: toplam ders saati, girilen (geçmiş), iptal / ertelenen.
  - **Özel ders öğrencileri** tablosu: ad (renk noktası), yapılan, kalan (planlı), iptal, saat, toplam satırı.
  - **Kurum sınıfları** tablosu: sınıf, yapılan (ders saati), kalan, iptal, toplam; Etüt ve Deneme sınavı ayrı satır.
  - **Aylık özet** (son 12 ay çubuk grafik).
- **Gelir – gider:** toplam giren, toplam çıkan, özel ders tahsilatı, Ödemelerim, kategorilere göre; aylık / yıllık; aylara göre giren–çıkan grafiği.
- **Maliyet:** özel ders saat başı net (ders başı masraf düşülmüş), kurum saat başı, toplam net kazanç; öğrenci bazında kazanç ve saat başı net.
- **İptaller:** dönemdeki iptaller, nedenlere göre dağılım, öğrenci / sınıf bazında iptal oranı.

### 3.11 Ayarlar

Bölüm listesi (iPhone Ayarlar gibi gruplu liste; tablette solda bölümler, sağda içerik):

1. **Görünüm ve genel** — adınız; **Tema** kartları (önizlemeli); açık / koyu / telefona göre; yazı boyutu; **Uygulama kilidi** (4 haneli PIN aç / değiştir / kapat).
2. **Menü ve ana sayfa** — menü sırası (oklarla) ve gizleme; ana sayfa kartlarının sırası ve gizleme; varsayılana dön.
3. **Ders ve program** — kurum sınıflarına ad ve renk; **çalışma saatleri** (başlangıç–bitiş, boş saat önerileri için);
   **kurum zil saatleri** (programdan öğrenilir, sıfırla); **okul / kişisel tatiller** (başlangıç–bitiş);
   **kişisel etkinlik kategorileri**; görev kategorileri.
4. **Bildirimler** (Android) — ders başlamadan önce (kaç dk), ödeme günü gelen öğrenciler (09:00), Ödemelerim son gün hatırlatması (kapalı / son gün / 1–3 gün önce),
   **sabah özeti**, sınavlar (bir gün önce 19:00), deneme bildirimi.
5. **Hesap ve eşitleme** — giriş yap / (yalnızca ilk kurulumda) hesap oluştur, eşitleme durumu ("Eşitlendi · az önce"), **Şimdi eşitle**,
   **Parolayı değiştir**, **Yeni kurtarma anahtarı**, **İki adımlı doğrulama** (aç / kapat), **Bağlı cihazlar** (son görülme, kaldır), **Çıkış yap**.
6. **Yedek ve veriler** — **Yedek al**, **Parolalı yedek al**, **Yedekten geri yükle**, haftalık "yedeği Drive'a gönder" hatırlatması;
   otomatik günlük kopyalar (listele, geri yükle); **Google Takvim** (.ics / .zip içe aktar; bugünden itibaren ya da tümünü .ics dışa aktar);
   **Çöp kutusu** (geri yükle, boşalt); **Tehlikeli bölge → Tüm verileri sil**.
7. **Güncellemeler** (Android) — kendiliğinden indir, şimdi denetle, indir ve kur, "Yeni sürüm hazır → Yeniden başlat".
8. **Yardım** — "Nasıl kullanılır?" sık sorulanlar; **hata raporu** (paylaş); **Yenilikler** (sürüm notları).

---

## 4. Diğer ekranlar ve pencereler

- **Giriş ekranı (iPhone / web):** Hesapla giriş yapılmadan uygulama açılmaz. Logo, "Kişiye özel uygulama…", kullanıcı adı,
  bu cihazın adı, parola, gerekirse 6 haneli doğrulama kodu, **Giriş yap**, **Parolamı unuttum** (kurtarma anahtarıyla yeni parola).
- **İlk açılış (karşılama):** "Hoş geldiniz 👋", ad; seçenekler: Hesabımla giriş yap, Kurum ders programını yükle, İlk öğrencimi ekle,
  Boş takvimle başla; **Başlayalım**.
- **Kurtarma anahtarı penceresi:** hesap açılınca bir kez gösterilir (ABCD-EFGH-…), kopyala, "Anahtarı güvenli bir yere yazdım" onayı olmadan devam edilmez.
- **PIN kilidi ekranı:** 4 haneli tuş takımı, "PIN'imi unuttum".
- **Kurum programını yükle (Excel):** dosya seç; önizleme (yeni eklenecek / zaten kayıtlı / daha önce silinmiş), art arda saatleri birleştir,
  yeni programda olmayan dersleri kaldır; **İçe aktar**.
- **Google Takvim'den içe aktar:** .ics / .zip seç, tüm gün etkinliklerini de ekle; kopya oluşmaz.
- **Boş saat bul:** süre (dk), tarih aralığı, günler, dersler arası pay → önerilen saatler; dokununca ders eklenir.
- **Sınav / teslim formu:** tür, ad, tarih, saat (isteğe bağlı), ilgili sınıf / öğrenci, konular, ana sayfada geri sayımda göster.
- **Görev formu:** ne yapılacak, son tarih (Bugün / Yarın / tarih), kategori / ilgili, not, önemli, tamamlandı, adımlar, ekler.
- **Ödeme al:** öğrenci seç ("Kimden ödeme alındı?"), tutar, tarih, yöntem, not.
- **Hata ekranı:** "Bir şeyler ters gitti — Verileriniz güvende", Yeniden aç, Hata raporunu paylaş.
- **Güncelleme şeridi:** "Yeni sürüm hazır" → Yeniden başlat / Sonra.

---

## 5. Tasarım için kısıtlar

- **Hiçbir özellik kaldırılmamalı**; yerleri değişebilir, birleştirilebilir.
- Telefon (390 pt genişlik, dikey) ve tablet (1280 px üstü, yatay) için ayrı düzen: tablette iki sütun / yan panel kullanılabilir.
- Açık ve koyu mod birlikte düşünülmeli.
- Parmakla kullanım: dokunma alanları en az 44 pt.
- Ders türleri renklerle ayrılır (kurum dersi, özel ders, kişisel); her öğrencinin ve sınıfın kendi rengi var.
- Sayı ve para gösterimleri Türkçe biçimde (1.250 ₺, 16.11.2026).
- Uygulama internetsiz de çalışır; eşitleme durumu bir yerde küçük bir rozetle görünmeli.
