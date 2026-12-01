# Yapılacaklar

## Sıradaki adımlar
- [ ] F. Aylık harcama hedefi (kategoriye göre sınır, aşınca uyarı)
- [ ] Ders Defteri'nden veliye WhatsApp mesajı (konu + ödev, tek dokunuş)
- [ ] Sunucu ve kayıt sistemi (eşitleme sunucusu hazır, kurulum bekliyor)
- [ ] docs/SONRA.md: veri şeması temizliği, uzaktan hata raporu

### Seçilmedi (v0.6 sonrası öneriler: ders modu, mesaj şablonları vb.)
- [ ] 1. **Ders modu**: derse girince tam ekran sayaç (kalan süre), tek dokunuşla hızlı not; süre bitince ders sonu ekranı kendiliğinden açılır
- [ ] 2. **Mesaj şablonları**: iptal ("Bugünkü dersimiz iptal, telafi …"), ödev hatırlatma, ders özeti, ödeme — düzenlenebilir, tek dokunuşla WhatsApp
- [ ] 3. **Materyal kütüphanesi**: çalışma kâğıdı / PDF / fotoğraf saklama, derse ekleme, öğrenciye gönderme
- [ ] 4. **Sabah hazırlık listesi**: bugünkü derslere göre götürülecekler (kitap, fotokopi, ödev kontrolü)
- [ ] 5. **Haftalık denge**: kurum + özel ders + yüksek lisans + kişisel toplam saat; aşırı yüklü haftalarda uyarı
- [ ] 6. **Dönem sonu öğrenci raporu (PDF)**: işlenen konular, kitaplar, ödev düzeni, notlar — veliye gönderilebilir
- [ ] 7. **Widget'ta hızlı düğme**: ana ekrandan doğrudan "Ne işledim?" ve "Yeni ders"
- [ ] 8. **Akıllı öneriler**: "Ayşe 3 haftadır ödev yapmıyor", "8-H iki ders geride", "Bu ay 5 ders iptal oldu" gibi otomatik uyarılar

### Beklemede (daha önce seçilmedi)
- [ ] B. Ders planı · C. Hızlı ekleme cümlesi · F. Sınıf listesi ve yoklama · H. Kardeş/aile hesabı
- [ ] S. Genel arama · T. Haftayı kopyala · U. Günlük yük uyarısı · V. Dönem ayarları · W. Ders notu etiketleri · X. Özel derste "gelmedi" · Y. Boş saatleri paylaşma
- [ ] J. Ders sonu değerlendirme · K. Bekleme listesi · L. Derse fotoğraf ekleme

## Sıradaki fikirler

### 📈 Sınav ve deneme sonuçları (iş yükü az olacak şekilde)
Her sonucu elle girmek yorucu olacağı için girişi otomatikleştirecek seçenekler:

1. **Fotoğraftan okuma:** Deneme sonuç belgesinin (karne, optik sonuç çıktısı) fotoğrafını çek → uygulama
   ders bazında doğru/yanlış/net değerlerini okuyup önerir, sen sadece onaylarsın. (Yapay zekâ ile görüntü okuma;
   internet ve bir API anahtarı gerektirir.)
2. **Excel/PDF içe aktarma:** Kurumların veya yayınevlerinin verdiği toplu sonuç dosyalarını (sınıf listesi)
   tek seferde yükleyip öğrencilerle eşleştirme — kurum programı içe aktarmaya benzer.
3. **Hızlı giriş tablosu:** Bir sınav için tek ekranda tüm öğrenciler × dersler tablosu; sadece net yazılıp
   Tab ile geçilir (elle giriş gerekiyorsa en hızlı yol).
4. Sonuçlar öğrenci profilinde grafik olarak (net gelişimi, ders bazında güçlü/zayıf yönler) gösterilir ve
   veliye gönderilen özete eklenir.

### Takvim ve program
- [x] "Bugün" ana ekranı (sıradaki ders, notu eksikler, alacaklar)
- [x] ⭐ Kurum programı değişiklik raporu ("Salı 3. saat kaldırıldı, Perşembe'ye eklendi")
- [x] İptal → telafi dersi akışı (boş saat önerisi, orijinal derse bağlantı)
- [x] Boş saat bulucu (yeni öğrenciye saat vermek için)
- [x] Resmi tatiller / ara tatiller; tekrarlayan derslerin otomatik atlanması
- [x] Öğrencinin kalıcı ders saati değişikliği için tek adımlı sihirbaz
- [x] Kurum zil saatleri şablonu ("3. saat" seçerek ekleme)

### Ders defteri
- [ ] ⭐ Hızlı not şablonları, "önceki konunun devamı" önerisi
- [ ] ⭐ Sesli not → konu/ödev alanlarına otomatik ayrıştırma
- [ ] Müfredat/kazanım takibi ve ilerleme yüzdesi
- [ ] Aynı seviyedeki şubeleri karşılaştırma
- [ ] Ödev takibi (yapıldı/eksik)
- [ ] Resmi görünümlü ders defteri PDF dökümü

### Özel ders ve öğrenciler
- [x] Ödeme düzenleri: ders başı / toplu (ay sonu, her N ders) / paket; ileri tarihli ödeme sözü; ders bazında ödendi bilgisi
- [ ] ⭐ Ders sonrası tek dokunuşla veliye WhatsApp mesajı
- [x] Paket modeli ve kalan ders uyarısı
- [ ] Aylık sabit ücret (ders sayısından bağımsız) modeli
- [ ] Ödeme hatırlatma mesajı
- [ ] Veliye makbuz / dönem dökümü (PDF)
- [ ] Gelmedi / son dakika iptali ücret kuralı
- [ ] Öğrenci hedefleri (ör. LGS puan hedefi)
- [ ] Grup dersi (birden fazla öğrenci, ayrı ücret)
- [ ] Ev dersleri için adres, harita, yol süresi uyarısı

### Para ve raporlar
- [x] ⭐ Gelir paneli ve grafikler (aylık/yıllık, kurum vs özel)
- [x] Kurum ek ders puantaj dökümü
- [x] Kişisel aylık ödemeler (Ödemelerim)
- [ ] Gider takibi ve net kazanç
- [ ] Yıllık gelir özeti

### Hatırlatma ve otomasyon
- [ ] ⭐ Bildirimler: ders öncesi hatırlatma, ders sonrası "ne işledin" bildirimi
- [ ] Haftalık özet bildirimi
- [x] Ana ekran widget'ı

### Veri ve güvenlik (sonraya bırakıldı)
- [ ] Gerçek kullanıma geçerken sabit APK imza anahtarı (güncellemeler veri silinmeden üstüne kurulsun)
- [x] ⭐ Bulut eşitleme (telefon + tablet) — v0.11
- [ ] Görev eklerini (dosya/fotoğraf) de eşitlemek
- [ ] Bilgisayardan tarayıcıyla kullanım (web sürümünü aynı hostinge koymak)
- [ ] Google Drive'a otomatik haftalık yedek
- [ ] Parmak izi / PIN kilidi
- [ ] Google Takvim ile otomatik eşitleme

### Yapay zekâ destekli
- [ ] Doğal dille komut ("Ayşe'nin yarınki dersini cumaya al")
- [ ] Öğrenciye çalışma planı / sonraki konu önerisi
- [ ] Ay sonu kişiselleştirilmiş veli raporu

## Tamamlananlar
- v0.1 Takvim, kurum programı içe aktarma (kopyasız), ders defteri, özel ders ücret/ödeme takibi, özet, yedekleme
- v0.2 Android APK (Capacitor), GitHub Actions ile otomatik derleme
- v0.3 Öğrenci profil sayfası (geçmiş, hızlı kayıt, kitaplar, notlar, ödemeler); takvimde sürükle-bırak,
  süre değiştirme, geri al, seriye uygula, çakışma uyarısı, çoğaltma, kaydırarak gün değiştirme
- v0.4 Modern arayüz: kenar menüsü, alt menü, "+" düğmesi, Bugün ekranı, yeni takvim görünümü, koyu tema, Inter yazı tipi ve simgeler
- v0.5 Ödeme sistemi (ders başı/toplu/paket, söz, ayrı alacak dağılımı), boş saat bulucu, telafi, tatiller, zil saatleri, değişiklik raporu, ders düzeni, gelir paneli, ek ders puantajı, Android ana ekran widget'ı
- v0.6 Sade ödeme modeli (tek bakiye, "ne zaman öder", tarihi belirsiz ödeme notu, toplam/gecikmiş);
  akıcı takvim (3 gün, kaydırma animasyonu, iki parmak yakınlaştırma, özet kartı, 24 saat seçici, ay görünümünde
  gün paneli); ders bitiş ekranı; Bugün'de kaydırarak Yapıldı/İptal; görevler; sınav/yazılı takvimi; haftalık bakış;
  kurum sınıf sayfası; öğrenci arama/sıralama; toplu ücret güncelleme; tablette çift panel; çöp kutusu (30 gün);
  tema ve yazı boyutu; Android bildirimleri ve simge kısayolları
- v0.7 Sadeleştirme: sade etkinlik formu (konu/ücret yok), "ne yaptık" sadece öğrenci ve sınıf dosyasında (tarihli günlük),
  not uyarıları kaldırıldı, Ders Defteri sekmesi kaldırıldı (4 sekme), küçük özet kartı, sade Bugün ekranı,
  takvim 24 saat + ⋯ menü + katman filtresi, öğrenci dosyası 3 sekme (Dersler / Ödeme işlemleri / Bilgiler),
  listede tutar yok, öğrenciye gösterilebilir ekran (R), kişisel kategoriler ve yüksek lisans takibi (P),
  gün.ay.yıl tarih girişi, Raporlar'da Alacaklar, Ayarlar'da Gelişmiş bölümü
- v0.7.1 Kod incelemesi düzeltmeleri: iptal edilmeyen geçmiş dersler otomatik yapılmış sayılır (ücret açığı kapandı),
  aynı güne ikinci kayıt üzerine yazmaz, açılışta veri yükleme yarışı giderildi, imza anahtarı derlemeler arasında
  saklanır, ölü kod ve 97 kullanılmayan stil kuralı temizlendi
- v0.8 Sistem ve tasarım: dosya tabanlı depo, açılışta doğrulama ve sağlam kopyalar, şema geçişleri, günlük otomatik
  yedek (Belgeler/DersAsistani), parolalı yedek; hata raporu, ESLint, uçtan uca testler (CI); küçük .xlsx okuyucu;
  genel arama, telafi planlama, ders ve hesap dökümü, PIN kilidi, kılavuz, yenilikler; canlı ve renkli tasarım,
  seçilebilir ana renk, animasyonlar (açılış, sayfa geçişi, listeler); stil dosyaları ekran bazında bölündü
- v0.9 Görevler sekmesi (yapılacaklar listesi), Ödemelerim (kişisel aylık ödeme takibi, 12 aylık toplu görünüm,
  Bugün'de yaklaşan ödemeler), Google Takvim yedeğini (.zip/.ics) içe aktarma, ay görünümünde gün paneli ve "Güne git",
  öğrenciye özel bilgi alanları, döküm ekranındaki beyaz ekran hatası
- v0.10 Android geri hareketi, görev kategorileri / sıralama / önemli işareti / alt adımlar / ekler,
  takvimde sade kutular, takvimin PDF çıktısı, arama kutusu; Ödemelerim hatırlatma, takvimde ödeme günleri,
  aylık giren / çıkan; yeni ana ekran widget'ı; kalıcı APK imzası
- v0.24 Hesap sistemi: giriş / hesap oluştur / parolamı unuttum, kurtarma anahtarı, parola değiştirme, davet kodu;
  veri anahtarı cihazda üretilir ve kilitli saklanır; PHP sertleştirme (.user.ini, .htaccess beyaz liste, veri web kökü dışında).
  Sunucu adresi gelince src/lib/sync.ts DEFAULT_SERVER doldurulacak
- v0.23 Temaya özel açılış ekranı: her temanın göğü, manzarası ve hareketi (yaprak, kar, sis, yıldız);
  yalnızca web tarafı (public/splash.js), Android açılışına dokunulmadı
- v0.22 İptal nedenleri + rapor, sabah özeti bildirimi, widget'tan görev tamamlama ve derse gitme (yerel düzey 4),
  okunurluk düzeltmeleri (npm run contrast)
- v0.21 Genel düzenleme: yeni logo ve tek açılış, widget simgeleri, 7 sayfalık menü, 6 kartlı ana sayfa, 3 sekmeli
  raporlar, kurulum ekranı, klasik tema kaldırıldı, haftalık yedek hatırlatması, kod/CSS temizliği, sayfa bölme
  (ertelenenler: docs/SONRA.md)
- v0.20 Geri sayım kartı, 3 yeni widget (Sıradaki ders, Unutma, Geri sayım), temalı sistem çubukları (yerel düzey 2),
  takvim sağ paneli gizlenebilir, iyi geceler, puantaj kaldırıldı
- v0.19 Yeni açılış ekranı (temaya göre), Ders Defteri sayfası, öğrenci sınıfı + süzgeç, dar kenar menüsü, takvim
  sağ paneli tablette, uyumlu koyu tema
- v0.18 Haftada birden çok gün tekrar (gün başına saat), tatillerde de ekleme, toplu etüt/deneme, ödemede bitiş ayı
- v0.17 Takvim yeniden tasarım (sağ panel, hap gün başlıkları, simgeli kutular), sayfa başlıklarında manzara, Ayarlar
  bölümlere ayrıldı, açık/koyu düğmesi Ayarlar'a taşındı
- v0.16 Yeni Bugün sayfası: özet çipleri, Ders Defteri (konuyu ana sayfadan yazma), Hatırlatmalar, Boş Saatler, Sınav
  geri sayımı, haftalık grafik, geçen dersin konusu/ödevi, hızlı görev ekleme
- v0.15 Manzaralı temalar (7 manzara + mevsime göre + klasik), koyu kenar menüsü, açık/koyu düğmesi
- v0.14 Gider/gelir kategorileri, kaydettikten sonra Geri al (Ctrl+Z), eşitleme çakışma uyarısı, koleksiyon bazlı kayıt
  dosyaları (telefonda tek yazma), Latin yazı tipleri, parça parça liste, takvim önbelleği, Takvim/Ayarlar kodu bölündü,
  erişilebilirlik (odak halkası, etiketler, klavye, büyük yazıda tablolar)
- v0.13 Menü yeniden düzenlendi (Sınıflar, Kişisel, Ödemeler ayrı; sıralama/gizleme), Gelirlerim (kurum, maaş, ek
  gelirler), tekrar sıklığı (2/3/6/12 ayda bir, seçili aylar), Raporlar (ders sayıları, gelir–gider, maliyet, CSV),
  elle sınıf + etüt/deneme türü, Kişisel'de kategori ekleme, iptal edilen ders yer kaplamaz, şema 6
- v0.12 Yeni ana sayfa (zaman çizelgesi, sıradaki ders, hızlı işlemler, bu hafta, mini takvim, notlarım, yaklaşanlar, zil),
  ödeme hatırlatıcısı (menü baloncuğu), kurum ödemeleri, öğrenci notları ayrı sekmede, tek seferlik dersler ders düzeninde
  ayrı, takvimde haftalar arası sürükleme
- v0.11 Telefon ↔ tablet eşitleme (kendi PHP sunucusu, uçtan uca şifreli), uygulama içi otomatik güncelleme
  (arayüz paketi APK'sız; gerekirse APK uygulama içinden), hatalı güncellemede kendiliğinden geri dönüş

## Bekleyenler (kullanıcı tarafında)
- [ ] Kalıcı imza anahtarı (GitHub Secrets) ya da Google Play kapalı test
- [ ] Depoyu gizli yapma (GitHub → Settings → Danger zone → Change visibility)
- [ ] Gerçek telefonda deneme: otomatik yedek, bildirimler, widget, kısayollar, animasyon akıcılığı
- [ ] Hosting + alan adı alıp eşitleme sunucusunu kurmak (docs/ESITLEME-KURULUM.md)
- [ ] Barındırma (hosting) planı: telefon + bilgisayar eşitleme ve kişisel web sitesi (sadece plan yapıldı)
