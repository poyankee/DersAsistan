/** Uygulama sürümü ve "bu sürümde neler değişti" listesi (Ayarlar → Yenilikler) */
export const APP_VERSION = '0.32'

/** Bu arayüz paketinin derleme numarası (yerelde 0) */
export const BUILD: number = typeof __BUILD__ === 'number' ? __BUILD__ : 0

/**
 * Bu arayüzün ihtiyaç duyduğu yerel (Android) kod düzeyi. Android tarafındaki
 * UpdaterPlugin.NATIVE_LEVEL ile aynı tutulur; yalnızca android/ klasöründe değişiklik olunca artırılır.
 * Telefondaki düzey daha düşükse güncelleme APK ile yapılır.
 */
export const NATIVE_LEVEL = 4

export const CHANGELOG: { version: string; items: string[] }[] = [
  {
    version: '0.32',
    items: [
      'PIN artık her girişte sorulmaz: Ayarlar → Görünüm → Uygulama kilidi\'nden süre seçin (her seferinde, 5 dk, 15 dk, 1 saat, 4 saat; varsayılan 15 dk)',
      'PIN kilidinde deneme sınırı: 5 yanlıştan sonra bekleme süresi başlar',
      'iPhone: klavye açılınca ödeme ve diğer pencereler klavyenin altında kalmaz',
      'iPhone: sayfa aşağı çekilince üstte boşluk açılmaz',
      'iPhone: HTML gibi içinde kod çalışabilecek ekler açılmaz, indirilir',
      'Yardım metinleri yeni menüye göre güncellendi',
    ],
  },
  {
    version: '0.31',
    items: [
      'Yeni Cam görünümü: renkli yumuşak zemin, buzlu cam kartlar, yüzen menü (koyu modda da)',
      'Daha sade menü: Bugün, Takvim, Öğrenciler, Para, Görevler. Defter ve ders raporu Öğrenciler\'de; gelir–gider ve maliyet raporu Para\'da',
      'Tek + düğmesi: ders, görev, sınav, ödeme al, gider öde, not, öğrenci',
      'Bugün: sıradaki derse kalan süre halkası, günün akışı ve tek "Bekleyenler" kutusu',
      'Ayarlar 4 grupta; telefonda sağ üstteki daireden açılır',
      'iPhone: Ana Ekran\'dan açılınca ya da yazı kutusuna dokununca sayfa yakınlaşmaz',
    ],
  },
  {
    version: '0.30',
    items: [
      'Sunucu MySQL veritabanıyla çalışır: veriler hosting panelindeki veritabanında (phpMyAdmin\'de görünür, içerik şifreli) durur',
    ],
  },
  {
    version: '0.29',
    items: [
      'Güvenlik yaması: sunucu kişiye özel, yalnızca sizin hesabınız açılabilir (davet sistemi kaldırıldı)',
      'iPhone / web sürümü hesapla giriş yapılmadan açılmaz; çıkışta o cihazdaki veriler silinir',
      'Paket yanlış klasöre yüklenirse uygulama uyarır (sunucu sessizce bozulmaz)',
      'Kullanılmayan kodlar temizlendi',
    ],
  },
  {
    version: '0.28',
    items: [
      'Yeni "Sade" tasarım: sakin renkler, tek mavi vurgu, iPhone tarzı yazı tipi, düğmeler ve kartlar (tüm sayfalarda, açık ve koyu modda)',
      'Ana sayfada haftanın günleri şeridi; dersler okunaklı liste hâlinde',
      'Eski manzaralı temalar Ayarlar → Görünüm\'de seçilebilir; seçim telefon ve tablette aynı olur',
    ],
  },
  {
    version: '0.27',
    items: [
      'iPhone ve iPad: Safari\'den açıp "Ana Ekrana Ekle" ile kurulur, internet yokken de çalışır',
      'İki adımlı doğrulama: girişte parolanın yanında doğrulama uygulamasının kodu da istenir (Ayarlar → Hesap ve eşitleme)',
      'Web sürümünde sıkı güvenlik politikası ve sunucudaki dosyaların her gün otomatik denetimi',
    ],
  },
  {
    version: '0.26',
    items: [
      'Güncellemeler dijital imzalı: uygulama yalnızca bizim imzaladığımız güncellemeyi kurar (sunucu ele geçirilse bile sahte güncelleme kurulamaz)',
      'Güncellemeler kendi sunucumuzdan gelir; sunucuya ulaşılamazsa GitHub yedek olarak kullanılır',
    ],
  },
  {
    version: '0.25',
    items: [
      'Hesap sunucusu hazır: Ayarlar → Hesap ve eşitleme\'de artık adres yazmadan giriş yapılır',
      'İlk açılışta "Hesabımla giriş yap" seçeneği (başka cihazdaki verileriniz gelsin)',
    ],
  },
  {
    version: '0.24',
    items: [
      'Hesap sistemi: kullanıcı adı ve parolayla giriş, "Hesap oluştur" ve "Parolamı unuttum"',
      'Kurtarma anahtarı: hesap açılınca bir kez gösterilir; parola unutulursa onunla yeni parola belirlenir',
      'Parolayı değiştir ve yeni kurtarma anahtarı oluştur (mevcut parola sorulur; diğer cihazlar yeniden giriş ister)',
      'Sunucu sahibi başkalarına tek kullanımlık davet kodu verebilir; davetsiz kimse hesap açamaz, kimse başkasının verisini göremez',
      'Uçtan uca şifreleme korundu: veri anahtarı cihazda üretilir, sunucuya yalnızca kilitli hâli gider',
      'Sunucu güvenliği: PHP\'nin son yıllardaki açıklarına karşı sertleştirme, veriler web kökü dışında, PHP sürümü eskiyse uyarı',
    ],
  },
  {
    version: '0.23',
    items: [
      'Yeni açılış ekranı: seçtiğiniz temanın göğü ve manzarasıyla açılır',
      'Her temanın kendi hareketi: Sonbahar\'da düşen yapraklar, Kış\'ta kar, Orman\'da göl ve sis, Çayır\'da çiçekler, Lavanta\'da tarlalar, Gece\'de parlayan yıldızlar ve kayan yıldız',
      'Koyu modda açılış da gece manzarasına döner',
    ],
  },
  {
    version: '0.22',
    items: [
      'İptal nedenleri: iptal edilen derse dokununca nedeni seçin (öğrenci gelmedi, erteledi, hastalık, tatil…); Raporlar → Dersler\'de kim, ne sıklıkla, hangi nedenle iptal etti',
      'Sabah özeti bildirimi: günün dersleri, görevleri, sınavları ve yaklaşan teslimler tek bildirimde (Ayarlar → Bildirimler, saat seçilebilir)',
      'Widget\'tan işlem: Bugün widget\'ındaki görevi halkaya dokunarak tamamlayın; derse dokununca o ders açılır',
      'Okunurluk: açık ve koyu temada soluk yazılar, seçili çipler ve ders kutuları daha okunaklı',
      'Bu sürüm bir kez APK güncellemesi ister (widget işlemleri için)',
    ],
  },
  {
    version: '0.21',
    items: [
      'Yeni logo (açık defter, onay ve güneş); Android 13\'te tema renkli simge, yeni bildirim simgesi',
      'Tek ve sade açılış: Android açılış ekranı ile uygulamanın açılışı aynı logo ve renkte',
      'Widget\'lar yeni simgelerle: Unutma ve Geri sayım\'da emojiler yerine temanın renginde simgeler',
      'Daha sade menü: Sınıflar artık Öğrenciler\'in, Kişisel Görevler\'in sekmesi (7 sayfa)',
      'Ana sayfa varsayılan 6 kartla gelir; diğerleri "Ana sayfayı düzenle"den açılır',
      'Raporlar 3 sekme: Dersler, Gelir – gider, Maliyet',
      'İlk açılışta kısa kurulum: ad, tema ve "program yükle / öğrenci ekle / boş başla"',
      'Klasik renkli tema kaldırıldı (eski ayar Gün batımı olarak açılır)',
      'Haftalık yedek hatırlatması: yedeği tek dokunuşla Drive\'a ya da kendinize gönderin (Ayarlar → Yedek ve veri)',
      'Listelerde tek tip tarih: Bugün, Yarın, 17 Ara Pzt',
      'Daha hızlı açılış: sayfalar ayrı yüklenir; tek yazı tipi; widget verisi seyrek yazılır',
      'Bu sürüm bir kez APK güncellemesi ister (yeni simge ve açılış ekranı için)',
      'Düzeltme: Android 8–11\'de açılış ekranı yüzünden uygulamanın açılmaması giderildi',
    ],
  },
  {
    version: '0.20',
    items: [
      'Ana sayfada Geri Sayım: projeler (ileri tarihli görevler), sınavlar ve tek seferlik etkinliklere kaç gün kaldığı; görev ve etkinlik formunda "geri sayımda göster"',
      'Yeni widget\'lar: Sıradaki ders (temanın renginde, büyük yazı), Unutma (yazılmamış ders, beklenen ödeme, geciken görev, yaklaşan teslim), Geri sayım',
      'Bugün widget\'ı temanın rengini alır, renkleri sadeleşti',
      'Android\'in üst ve alt çubukları uygulamanın rengine boyanır',
      'Takvim: sağ panel gizlenip açılabilir (odak modu); alttaki "Yeni Etkinlik" düğmesi kaldırıldı',
      'Gece saatlerinde "İyi geceler" (22:00–05:00)',
      'Puantaj ve kurum ücret tahmini kaldırıldı; kurum ödemesini Gelirlerim\'e kendiniz eklersiniz',
      'Bu sürüm bir kez APK güncellemesi ister (uygulama içinden; verileriniz korunur)',
    ],
  },
  {
    version: '0.19',
    items: [
      'Yeni açılış ekranı: çalışma masası çizimi, logo, ilerleme çubuğu; seçili temanın renklerinde (koyu temada koyu)',
      'Ders Defteri artık soldaki menüde: bekleyen kayıtlar (yaz / gerek yok / bu sınıf için sorma), yazılan konular ve ödevler, öğrenci–sınıf süzgeci, arama',
      'Öğrencilere sınıf: 1–12, Mezun, Üniversite / LGS hazırlık, KPSS, DGS, ALES, YDS ya da "Diğer"; Öğrenciler\'de sınıfa göre süzgeç',
      'Kenar menüsü varsayılan olarak dar; alttaki düğmeyle genişletilir (tercih hatırlanır)',
      'Takvimin sağ paneli tablette de görünür',
      'Koyu tema yeniden renklendirildi: menü, manzara ve kartlar temanın tonunda uyumlu',
    ],
  },
  {
    version: '0.18',
    items: [
      'Haftalık tekrarda birden çok gün: ör. Salı ve Perşembe; her gün için ayrı başlangıç saati',
      'Tekrarlanan dersler resmi tatillerde de eklenir (takvimde tatil görünür); istenirse "tatilleri atla"',
      'Bir serideki dersi taşıyınca yalnızca aynı gün ve saatteki sonraki dersler değişir',
      'Toplu etüt / deneme sınavı: sınıf yerine "Tüm sınıflar" seçilebilir; puantaj ve ders sayılarında ayrı satır',
      'Ödemelerim / Gelirlerim kaleminde bitiş ayı seçilebilir',
      'Düzeltmeler: Sınıflar sayfasındaki manzara sayfanın altına oturur; dar menüde arama düğmesi taşmaz',
    ],
  },
  {
    version: '0.17',
    items: [
      'Yeni takvim görünümü: tarih aralığı, hap biçimli gün başlıkları (bugün dolu), simgeli ders kutuları, "Yeni Etkinlik" düğmesi',
      'Takvimin sağ paneli: günün tarihi ve sözü, Bugünkü Dersler, Bu Hafta / Görevler, Haftalık Yoğunluk, Hızlı İşlemler (geniş ekranda)',
      'Öğrenciler, Sınıflar, Kişisel, Görevler, Ödemeler ve Raporlar başlıklarında manzara',
      'Ayarlar bölümlere ayrıldı: Görünüm, Menü ve ana sayfa, Dersler ve takvim, Bildirimler, Hesap, Yedek, Güncellemeler, Yardım',
      'Açık / koyu seçimi kenar menüsünden kaldırıldı; Ayarlar → Görünüm ve genel\'de',
      'Sınıfın adı zaten "Etüt" içeriyorsa "· Etüt" eki tekrar yazılmaz',
    ],
  },
  {
    version: '0.16',
    items: [
      'Yeni Bugün sayfası: başlıkta günün özeti (yapılan ders, kayıt bekleyen, görev, ödeme) ve günün sözü',
      'Ders Defteri kartı: biten dersin konusunu doğrudan ana sayfadan yazın (Enter) ya da konusuz "yapıldı" sayın',
      'Bugünün Dersleri: konusu yazılanlarda ✓, yazılmayanlarda ✍️, süren derste ilerleme çubuğu ve konu özeti',
      'Sıradaki Ders: geçen derste ne işlendiği ve verilen ödev',
      'Bu Hafta: ders sayısı, toplam saat, öğrenci ve günlere göre ders saati grafiği (güne dokununca o gün açılır)',
      'Hatırlatmalar: ödeme bekleyen dersler (tutarsız), son günü yaklaşan ödemelerim, geciken ve bugünkü görevler',
      'Boş Saatler: günün boş aralıkları; dokununca o saate ders eklenir. Sınavlar: kalan gün sayacı',
      'Görevlerim kartından bugüne hızlı görev ekleme; Hızlı İşlemler\'e Sınav Ekle ve Boş Saat Bul',
    ],
  },
  {
    version: '0.15',
    items: [
      'Manzaralı temalar: Gün batımı, Sonbahar, Orman, Kış, Çayır, Lavanta, Gece; ya da mevsime göre kendiliğinden (Ayarlar → Görünüm → Tema)',
      'Koyu kenar menüsü, altında manzara; ana sayfa başlığında, Sıradaki Ders kartında ve takvimin gün panelinde manzara',
      'Kenar menüsünün altında açık / koyu düğmesi',
      'Eski renkli görünüm "Klasik renkli" olarak duruyor',
    ],
  },
  {
    version: '0.14',
    items: [
      'Gider ve gelir kategorileri (Fatura, Kira, Kredi / Kart, Maaş, Kurum…): kalemde seçilir, Ödemelerim\'de dağılım, Raporlar → Gelir–gider\'de kategori tablosu',
      'Kaydettikten sonra "Geri al": ders, görev, sınav, öğrenci ve ödeme formlarında; klavyede Ctrl+Z',
      'Eşitlemede aynı kayıt iki cihazda birden değişirse uyarı verilir',
      'Daha hızlı ve güvenli kayıt: yalnızca değişen bölümler yazılır, telefonda çift kayıt kaldırıldı',
      'Uzun listeler (ders geçmişi, tamamlanan görevler) parça parça açılır; takvim haftaları önbellekten çizilir',
      'Daha küçük güncelleme paketi (yalnızca Türkçe yazı tipi dosyaları)',
      'Erişilebilirlik: klavyeyle gezinme ve odak halkası, ekran okuyucu etiketleri, büyük yazıda tabloların sığması',
    ],
  },
  {
    version: '0.13',
    items: [
      'Yeni menü: Sınıflar, Kişisel ve Ödemeler ayrı sayfalar; menü sırası ve gizleme Ayarlar → Menü düzeni',
      'Ödemeler: Ödemelerim, Gelirlerim (maaş, kurum ödemeleri, ek ve tek seferlik gelirler), Alacaklar',
      '2 ayda bir, 3 ayda bir, yılda bir ya da seçili aylarda tekrarlayan ödemeler',
      'Raporlar: ders sayıları (bu ay kime kaç ders), gelir–gider, maliyet ve saat başı kazanç, Excel\'e aktarma',
      'Sınıflar: elle sınıf ekleme; kurum dersinde Ders / Etüt / Deneme sınavı türü',
      'Kişisel sayfasından kategori ekleme',
      'İptal edilen ders takvimde yer kaplamaz',
      'Ana sayfa kartları gizlenip sıralanabilir (ana sayfanın altında "Ana sayfayı düzenle")',
      'Hızlandırma: büyük görev listelerinde yazarken gecikme giderildi, eşitleme daha az işlemci kullanır',
    ],
  },
  {
    version: '0.12',
    items: [
      'Yeni ana sayfa: günün dersleri zaman çizelgesi, sıradaki ders, hızlı işlemler, görevler, bu hafta, takvim, notlarım, yaklaşanlar',
      'Ödeme hatırlatıcısı: ödemesi alınmamış dersler için menüde baloncuk ve zil; tek dokunuşla "Alındı" ya da "Sonra"',
      'Kurum ödemeleri: Raporlar → Puantaj / Kurum; puantajla karşılaştırma, giren/çıkan\'a gerçek tutar',
      'Öğrenci dosyası: ders kayıtları ve notlar ayrı sekmelerde',
      'Ders düzeni: tek seferlik dersler "Her … günü" diye görünmez',
      'Takvim: dersi haftanın kenarına sürükleyip bekletince önceki/sonraki haftaya geçer',
    ],
  },
  {
    version: '0.11',
    items: [
      'Telefon ↔ tablet eşitleme: kendi hostinginize kurduğunuz sunucu ile; veriler cihazda şifrelenir',
      'Uygulama içi güncelleme: yenilikler kendiliğinden iner, APK kurmanız gerekmez',
      'Ayarlar\'da Eşitleme ve Güncellemeler bölümleri',
      'Güvenlik: kurulum kodu, kaba kuvvete karşı sınırlar, kaybolan cihazı kaldırma, şifreli silme işaretleri, yalnızca HTTPS',
    ],
  },
  {
    version: '0.10',
    items: [
      'Android geri hareketi artık önceki ekrana döner (en sonda uygulamadan çıkar)',
      'Görevler: kategoriler ve kategoriye göre süzme, sıralama (en yeni üstte), önemli işareti',
      'Görev ayrıntıları: alt adımlar, fotoğraf / dosya ekleme',
      'Yeni görev yazarken listenin titremesi giderildi',
      'Takvimde kutularda yalnızca ad; saat dokununca görünür',
      'Takvimi haftalık / aylık PDF olarak alma ve yazdırma; ders dökümü de telefonda PDF olabilir',
      'Arama kutusu yenilendi',
    ],
  },
  {
    version: '0.9',
    items: [
      'Görevler artık ayrı bir sekme: yapılacaklar listesi (gecikenler, bugün, bu hafta, daha sonra)',
      'Ödemelerim (Raporlar): kredi kartı, kira, fatura gibi aylık ödemeler; ödendi işareti, aylık ve 12 aylık toplu görünüm',
      'Ödemelerim: son günden önce bildirim, takvimin ay görünümünde ödeme günleri, aylık giren / çıkan / kalan',
      'Google Takvim yedeğini (.zip / .ics) içe aktarma; tekrar yüklemede kopya oluşmaz',
      'Takvim ay görünümünde güne dokununca yan panelde o günün listesi ve "Güne git"',
      'Öğrenci dosyası → Bilgiler: kendi alanlarınızı ekleyin (okul, veli adı, hedef…)',
      'Yeni ana ekran widget\'ı: ana renkte başlık, şu an / sıradaki ders, renkli ders listesi, görevler, hızlı ekleme, koyu tema',
      'Ders dökümünden geri dönememe (beyaz ekran) hatası giderildi',
    ],
  },
  {
    version: '0.8',
    items: [
      'Yeni, daha canlı tasarım; ana renk Ayarlar\'dan seçilebilir',
      'Genel arama: öğrenci, sınıf, konu ve ödevlerde',
      'İptal edilen derse telafi planlama',
      'Ders kayıtları ve ödeme dökümü (paylaş / yazdır)',
      'Uygulama kilidi (PIN)',
      'Otomatik günlük yedek, parolalı yedek, bozuk veriye karşı sağlam kopyalar',
      'Hata raporu, kullanım kılavuzu',
    ],
  },
  { version: '0.7', items: ['Sadeleştirme: sade etkinlik formu, "ne yaptık" yalnızca öğrenci ve sınıf dosyasında', 'Öğrenci dosyası: Dersler / Ödeme işlemleri / Bilgiler', 'Kişisel etkinlikler ve yüksek lisans takibi', 'Tarihler gün.ay.yıl'] },
  { version: '0.6', items: ['Sade ödeme modeli', '3 günlük görünüm, kaydırma ve yakınlaştırma', 'Görevler, sınav takvimi, bildirimler'] },
]
